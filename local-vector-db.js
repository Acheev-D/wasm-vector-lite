export class LocalVectorDB {
    /**
     * @param {string} wasmUrl - Path to the compiled bq-engine.wasm file
     */
    constructor(wasmUrl = 'bq-engine.wasm') {
        // Resolve absolute URL so the Blob Worker can find the WASM file
        this.wasmUrl = new URL(wasmUrl, window.location.href).href;
        this.msgId = 0;
        this.callbacks = new Map();

        // 1. The Worker Code (Injected as a String)
        const workerCode = `
            import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2';
            env.allowLocalModels = false;

            let wasmMemory, searchFn, extractor;
            const vectorSize = 384;
            const words = vectorSize / 32;
            let metadata = [];
            let count = 0;

            function quantize(floats) {
                const bin = new Int32Array(words);
                for (let i = 0; i < floats.length; i++) {
                    if (floats[i] > 0) bin[Math.floor(i / 32)] |= (1 << (i % 32));
                }
                return bin;
            }

            self.onmessage = async (event) => {
                const { id, action, text, wasmPath } = event.data;
                
                try {
                    if (action === 'init') {
                        const [res, pipe] = await Promise.all([
                            fetch(wasmPath),
                            pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2')
                        ]);
                        const { instance } = await WebAssembly.instantiate(await res.arrayBuffer());
                        wasmMemory = new Int32Array(instance.exports.memory.buffer);
                        searchFn = instance.exports.search;
                        extractor = pipe;
                        
                        self.postMessage({ id, status: 'ready' });
                    } 
                    else if (action === 'insert') {
                        const out = await extractor(text, { pooling: 'mean', normalize: true });
                        wasmMemory.set(quantize(out.data), count * words);
                        metadata.push(text);
                        count++;
                        self.postMessage({ id, status: 'inserted', count });
                    } 
                    else if (action === 'search') {
                        if (count === 0) return self.postMessage({ id, result: null });
                        
                        const out = await extractor(text, { pooling: 'mean', normalize: true });
                        const targetPtr = count * words;
                        wasmMemory.set(quantize(out.data), targetPtr);

                        let bestMatch = -1, lowestDist = Infinity;
                        for (let i = 0; i < count; i++) {
                            const dist = searchFn(targetPtr * 4, i * words * 4, words);
                            if (dist < lowestDist) { lowestDist = dist; bestMatch = i; }
                        }
                        self.postMessage({ id, result: { text: metadata[bestMatch], distance: lowestDist } });
                    }
                } catch (err) {
                    self.postMessage({ id, error: err.message });
                }
            };
        `;

        // 2. Compile the Blob URL
        const blob = new Blob([workerCode], { type: 'application/javascript' });
        this.worker = new Worker(URL.createObjectURL(blob), { type: 'module' });

        // 3. Setup the Communication Bridge
        this.worker.onmessage = (e) => {
            const { id, status, result, error } = e.data;
            if (this.callbacks.has(id)) {
                if (error) this.callbacks.get(id).reject(new Error(error));
                else this.callbacks.get(id).resolve(status || result);
                this.callbacks.delete(id);
            }
        };
    }

    _dispatch(payload) {
        return new Promise((resolve, reject) => {
            const id = this.msgId++;
            this.callbacks.set(id, { resolve, reject });
            this.worker.postMessage({ id, ...payload });
        });
    }

    // --- The Public Developer API ---
    async init() { return await this._dispatch({ action: 'init', wasmPath: this.wasmUrl }); }
    async insert(text) { return await this._dispatch({ action: 'insert', text }); }
    async search(text) { return await this._dispatch({ action: 'search', text }); }
}