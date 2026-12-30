import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "@fontsource-variable/commissioner/wght.css";
import "@fontsource-variable/figtree/wght.css";
import { createQueryClient } from "./account";
import App from "./App";
import "./index.css";
import { preferredLanguage, speak } from "./language";

const queryClient = createQueryClient(1);

// The right language comes first, so no text changes before the eyes of the person. Without it, English works
await speak(preferredLanguage()).catch(() => undefined);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
