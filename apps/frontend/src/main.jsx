import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

const root = document.getElementById("root");
const { siteName, heroTitle, heroSubtitle, heroBackgroundUrl } = root.dataset;
const initialSiteSettings = Object.entries({
  site_name: siteName,
  hero_title: heroTitle,
  hero_subtitle: heroSubtitle,
  hero_background_url: heroBackgroundUrl
})
  .filter(([, value]) => value !== undefined)
  .map(([key, value]) => ({ key, value }));

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <App initialSiteSettings={initialSiteSettings} />
  </React.StrictMode>
);
