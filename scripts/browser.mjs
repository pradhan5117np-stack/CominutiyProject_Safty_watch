import { existsSync } from "node:fs";
import { chromium } from "@playwright/test";

const chromePath = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const edgePath = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const executablePath = existsSync(chromePath)
  ? chromePath
  : existsSync(edgePath)
    ? edgePath
    : undefined;

export function launchBrowser(options = {}) {
  return chromium.launch({
    headless: true,
    ...options,
    ...(executablePath ? { executablePath } : {}),
  });
}
