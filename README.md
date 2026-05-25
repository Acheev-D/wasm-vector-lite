# WASM Vector Lite 🚀

A zero-dependency, multi-threaded WebAssembly Vector Database using 1-bit binary quantization for browser-based AI memory and RAG. 

Vector Lite allows you to search tens of thousands of high-dimensional embeddings (via HuggingFace Transformers.js) directly in browser RAM in milliseconds, without cloud providers, API keys, or UI freezing.

## ⚡ Architecture
* **Bare-Metal Speed:** Uses native WebAssembly memory and hardware `popcnt` instructions for rapid Hamming distance calculations.
* **1-Bit Quantization:** Compresses standard 32-bit floats into binary signatures to prevent browser memory crashes.
* **Zero UI Blocking:** Dynamically compiles a Web Worker via Blob URLs to keep the main thread running at 60 FPS during massive data ingestion.

## 📦 Quickstart

```javascript
import { LocalVectorDB } from 'wasm-vector-lite';

const db = new LocalVectorDB();
await db.init(); 

// Ingest text automatically
await db.insert("The speed of light is 299,792 km/s.");
await db.insert("Apples are red.");

// Search with semantic AI
const match = await db.search("How fast does light travel?");
console.log(match.text); // "The speed of light is 299,792 km/s."