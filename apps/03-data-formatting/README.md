# 3. Data formatting

Status: planned. Nothing is built or measured yet.

**Problem.** Numbers, currencies, dates and percentages are formatted thousands of times per second.

**Hypothesis.** Creating an `Intl.NumberFormat` inside render costs much more than using one.

**Planned fix.** Cache formatters by locale and options, format in the RxJS pipeline instead of in render, and move heavy transformations to a Web Worker.

**Metrics.** Cost per format (microbenchmark), render time.
