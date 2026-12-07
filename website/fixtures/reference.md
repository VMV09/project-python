---
id: reference-object-model
title: Python's Object Model
category: Foundations
description: Understand how Python represents objects, values and references.
difficulty: beginner
status: published
implementation: codebase/01_Object_Identity.py
---

## Variables are names, not containers.

<svg class="object-diagram" viewBox="0 0 700 300" role="img" aria-label="Names a and b both point to one list object containing one, two and three">
  <line x1="122" y1="76" x2="289" y2="148" stroke="#818cf8" stroke-width="4" />
  <line x1="122" y1="225" x2="289" y2="158" stroke="#818cf8" stroke-width="4" />
  <rect x="12" y="42" width="110" height="83" rx="14" fill="#282a36" stroke="#818cf8" stroke-width="3" />
  <rect x="12" y="183" width="110" height="83" rx="14" fill="#282a36" stroke="#818cf8" stroke-width="3" />
  <text x="67" y="96" text-anchor="middle" fill="#c7d2fe" font-size="40">a</text>
  <text x="67" y="237" text-anchor="middle" fill="#c7d2fe" font-size="40">b</text>
  <rect x="289" y="91" width="400" height="140" rx="18" fill="#282a36" stroke="#818cf8" stroke-width="3" />
  <text x="489" y="146" text-anchor="middle" fill="#a5a6b1" font-size="27">list object</text>
  <text x="489" y="197" text-anchor="middle" fill="#f6f6f9" font-size="40">[1, 2, 3]</text>
</svg>

<!-- experiment:start -->
```python
a = [1, 2, 3]
b = a
b.append(4)

print(a)
print(a is b)
```
<!-- experiment:end -->

<!-- challenge:start -->
## Problem

Explore how two names can refer to the same list object. Write a small program that creates a list, assigns a second name, changes the list through one name, and observes both names.

## Requirements

- Use a list and two variable names.
- Print both the values and an identity comparison.

## Expected behaviour

Both names should reflect a change to the shared list object.

## Hint

Try the `is` operator to compare object identity.
<!-- challenge:end -->
