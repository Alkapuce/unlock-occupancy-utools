import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      error: null
    };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error("UnlockOccupancyUtools render error", error);
  }

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <main className="page">
        <section className="panel">
          <div className="panel-header">
            <h2>页面加载失败</h2>
          </div>
          <div className="alert error">
            {this.state.error.message || "前端运行时出现异常。"}
          </div>
        </section>
      </main>
    );
  }
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
