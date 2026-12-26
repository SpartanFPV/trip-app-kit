// Puts the version on the page. Every copy of this app must show it: with no place for it, nothing is built.
import { createHash } from "node:crypto";

export function stamp(page, version, extra, when) {
  if (!/^\d+\.\d+\.\d+$/.test(version || "")) throw new Error(`package.json needs a version such as 1.2.0, not "${version}"`);
  const seen = page.replace(/<script[\s\S]*?<\/script>/g, "");
  const inside = (tag, mark) => (seen.match(new RegExp(`<${tag}[\\s>][\\s\\S]*?</${tag}>`)) || [""])[0].includes(mark);
  if (!inside("header", "<!--VERSION-->")) throw new Error("the header in src/page.html must show the version: put <!--VERSION--> back");
  if (!inside("footer", "<!--BUILD-->")) throw new Error("the footer in src/page.html must show the version: put <!--BUILD--> back");
  const code = createHash("sha256").update(version).update(page).update(extra).digest("hex").slice(0, 6);
  const label = `v${version} (${code})`, made = when.toISOString().slice(0, 16).replace("T", " ") + " UTC";
  return { label, page: page.split("<!--VERSION-->").join(label).split("<!--BUILD-->").join(`Version ${version}, build ${code}, made ${made}.`) };
}
