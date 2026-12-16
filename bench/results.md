# Local measurement, 2026-12-16

The measured machine ran Windows 11 x64 on a desktop CPU. Rust was 1.98.0, MSVC target, LLVM 22.1.8. C# used the installed .NET Framework 4.x compiler with optimization enabled and an x64 target.

Three runs per implementation produced these medians over seven measurements each.

| Run | Rust | C# |
| --- | ---: | ---: |
| 1 | 342.929 ms | 364.435 ms |
| 2 | 335.883 ms | 371.003 ms |
| 3 | 340.447 ms | 384.325 ms |

The combined median of all 21 measurements was **340.447 ms for Rust** and **371.003 ms for C#**. Rust reduced the measured kernel time by about **8.2%**. Every measurement returned checksum 22071680. A separate execution of run.sh compiled both source files and reproduced the checksum.

The result supports considering a native matching kernel if profiling identifies it as a major cost. It does not establish an 8.2% improvement for the complete application. Font rendering, parameter search, image processing, UI startup, and language scoring were outside this measurement. C# targeted the existing .NET Framework runtime, so this result is not a comparison against a recent .NET runtime.

A full Rust rewrite has not been implemented or benchmarked. Font rasterization and the Windows-specific GDI path require their own cross-platform design. Retaining the UI while benchmarking a replaceable core would make migration measurable.

The run.sh script routes compiler outputs, timing logs, and process-local TEMP/TMP to the explicitly supplied disposable directory. Rust toolchain installations keep their existing location. The script invokes rustc directly and does not invoke Cargo or download dependencies.
