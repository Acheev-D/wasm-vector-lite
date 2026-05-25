(module
  (memory (export "memory") 100)
  (func (export "search") (param $ptrA i32) (param $ptrB i32) (param $words i32) (result i32)
    (local $sum i32)
    (local.set $sum (i32.const 0))
    (block $exit
      (loop $loop
        (br_if $exit (i32.eqz (local.get $words)))
        (local.set $sum
          (i32.add
            (local.get $sum)
            (i32.popcnt
              (i32.xor
                (i32.load (local.get $ptrA))
                (i32.load (local.get $ptrB))
              )
            )
          )
        )
        (local.set $ptrA (i32.add (local.get $ptrA) (i32.const 4)))
        (local.set $ptrB (i32.add (local.get $ptrB) (i32.const 4)))
        (local.set $words (i32.sub (local.get $words) (i32.const 1)))
        (br $loop)
      )
    )
    (local.get $sum)
  )
)