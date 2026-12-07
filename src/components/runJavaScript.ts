// Run scripts in a worker owned by an opaque-origin iframe. The CSP blocks network access.
const runner = `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:">
<script>
  addEventListener("message", (event) => {
    if (event.source !== parent || typeof event.data !== "string") return;
    const workerSource = \`
      const send = postMessage.bind(self);
      function format(value) {
        if (typeof value === "string") return value;
        if (value instanceof Error) return String(value);
        try { return JSON.stringify(value) ?? String(value); }
        catch { return String(value); }
      }
      let messages = 0;
      for (const method of ["log", "info", "warn", "error", "debug"]) {
        console[method] = (...values) => {
          if (messages++ < 200) {
            send({ text: values.map(format).join(" ").slice(0, 4000), error: method === "error" });
          }
        };
      }
      onmessage = async ({ data }) => {
        try { await new Function(data)(); }
        catch (error) { send({ text: String(error), error: true }); }
        send({ done: true });
      };
    \`;
    const url = URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));
    const worker = new Worker(url);
    worker.onmessage = ({ data }) => {
      if (typeof data?.text === "string") {
        parent.postMessage({ text: data.text.slice(0, 4000), error: Boolean(data.error) }, "*");
      }
      if (data?.done === true) {
        worker.terminate();
        URL.revokeObjectURL(url);
        parent.postMessage({ done: true }, "*");
      }
    };
    worker.onerror = (error) => {
      worker.terminate();
      parent.postMessage({ text: error.message || "The JavaScript worker could not start.", error: true }, "*");
      parent.postMessage({ done: true }, "*");
    };
    worker.postMessage(event.data);
  }, { once: true });
</script>`;

export function runJavaScript(source: string, onOutput: (text: string, error?: boolean) => void) {
  return new Promise<void>((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.title = "JavaScript runner";
    frame.setAttribute("sandbox", "allow-scripts");
    frame.srcdoc = runner;
    let lines = 0;

    function cleanup() {
      clearTimeout(timeout);
      window.removeEventListener("message", receive);
      frame.remove();
    }

    function receive(event: MessageEvent) {
      if (event.source !== frame.contentWindow) return;
      if (typeof event.data?.text === "string" && lines++ < 200) {
        onOutput(event.data.text, event.data.error);
      }
      if (event.data?.done === true) {
        cleanup();
        resolve();
      }
    }

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Execution timed out after 3 seconds."));
    }, 3000);
    window.addEventListener("message", receive);
    frame.onload = () => frame.contentWindow?.postMessage(source, "*");
    document.body.append(frame);
  });
}
