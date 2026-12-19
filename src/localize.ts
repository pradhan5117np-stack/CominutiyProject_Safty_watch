import { localeCatalog } from "./localeCatalog";
export function tr(text: string): string {
  const language = localStorage.getItem("safety-watch-language");
  if (language !== "hi" && language !== "kn") return text;
  return localeCatalog[language][text] || text;
}
