import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import TrackPage from "./Track.jsx";
import "./theme"; // applies the saved Dark / Light choice before first paint

// ?track=1 opens the public "where is my order" page — no login needed.
const isTrack = new URLSearchParams(window.location.search).has("track");

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {isTrack ? <TrackPage /> : <App />}
  </React.StrictMode>
);
