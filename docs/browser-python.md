# Browser Python limitations

Python runs through Pyodide in a Web Worker on the learner's device. The runtime
loads on the first run, so that first run downloads the WebAssembly runtime and may
take longer than later runs. Runs are bounded by the editor's timeout and output
limit. Stop or timeout terminates the worker and creates a fresh one for the next
run; state from the terminated worker is lost.

The browser is not a general operating system. Code cannot launch host processes,
access arbitrary device files, use native sockets or run ordinary multiprocessing
workers. `input()` is unavailable in this editor. Browser network requests are
subject to the browser's origin and CORS rules, so many Python networking examples
will fail even when they work in a local terminal. Packages requiring unsupported
native extensions or system services may not import. The editor does not install
arbitrary packages on behalf of the learner.

The Python worker receives only code and run limits. It never receives Supabase
credentials or authentication tokens. The application does not send code, terminal
output or keystrokes to its server or analytics. Learners should use a local Python
installation for experiments that need operating system access, unsupported packages
or long-running computation.
