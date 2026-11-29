/** Buy me a coffee link with the takeout cup icon. */
export function CoffeeLink() {
  return (
    <a href="https://buymeacoffee.com/buushh" target="_blank" rel="noopener noreferrer" className="coffee-link">
      <img src="/coffee-cup.png" alt="" width="16" height="16" />
      Buy me a coffee
    </a>
  );
}

/** Who made Frizzle, with a Buy me a coffee link. Shown in the page footer. */
export default function Credit() {
  return (
    <p className="small muted credit">
      Frizzle · Made in Victoria, BC · <CoffeeLink />
    </p>
  );
}
