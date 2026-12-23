// Layout files are not screens, even when they fetch.
export default function Layout() {
  fetch('https://example.invalid/ping');
  return null;
}
