# Candidate-score microbenchmark

This benchmark compares the integer squared-error loop used by MosaicReader's legacy matcher. It keeps bounded early termination, identical data, and an observable checksum.

Run with an existing Rust MSVC toolchain and .NET Framework C# compiler in Git Bash on Windows.

```sh
bash bench/run.sh /path/to/disposable-output
```

No packages are downloaded. Compiler outputs and timing logs go to the supplied directory. The checked-in files contain source code only.

The workload contains 6,763 synthetic candidate vectors of 12 values, 64 targets, and 80 sweeps. Each process warms up with two sweeps and records seven measurements. A deterministic 32-bit linear congruential generator produces exactly the same vectors in both languages. Matching values range from 0 to 120, with a scaling factor of 224/256. Early exit stops a score once it exceeds the current minimum.

Both implementations use a separately allocated array for each candidate and a non-inlined scoring function. C# uses an optimized x64 .NET Framework build. Rust uses optimization level 3 and one code generation unit, without CPU-specific flags or unsafe indexing. Measured time excludes input generation, process startup, and the warm-up. Each measured checksum must equal **22071680**, with warm-up checksum **551792**.

These synthetic vectors exercise the loop and its branch behavior. They are not rendered glyphs, and the results do not measure an image recognition pipeline. The adaptive matcher also spends time generating fonts, estimating parameters, and searching sequences. Microbenchmark speedups cannot be applied directly to end-to-end recognition time.

The two programs deliberately keep their loops close. They do not compare the best possible implementation in either language, or modern .NET against Rust. SIMD, different memory layouts, recent .NET runtimes, caching, and fewer candidate evaluations could change the result substantially. The benchmark says nothing about font-rendering compatibility across operating systems.

See [results.md](results.md) for one local measurement.
