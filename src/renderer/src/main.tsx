import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { HashRouter, Routes, Route } from "react-router-dom"
import { App } from "./App.js"
import { TestPage } from "./TestPage.js"
import "./index.css"

const root = document.getElementById("root")
if (root) {
  createRoot(root).render(
    <StrictMode>
      <HashRouter>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/test" element={<TestPage />} />
        </Routes>
      </HashRouter>
    </StrictMode>
  )
}
