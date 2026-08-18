/**
 * The footer of a pre-launch page, which is a different object from the footer
 * of a product.
 *
 * It used to carry five columns — For Builders, Segments, Verification, For
 * Buyers, Company — each entry opening a preview dialog whose one real action
 * was "Sign in". That is a sitemap for a catalogue that has not opened and
 * accounts nobody can usefully hold yet, so every one of those links was an
 * invitation into a closed room. All of it is gone, along with the preview
 * dialogs, the newsletter field and the shell they shared.
 *
 * What is left is what a pre-launch page can honestly offer: who is publishing,
 * one way back to the only action on the page, and the year. The wait-list form
 * IS the newsletter here — a second email field asking for the same address a
 * few hundred pixels below the first is a form nobody fills twice.
 */
export function PreBookFooter({ onJoin }: { onJoin: () => void }) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[color:var(--pb-line)] bg-[color:var(--pb-film)] px-6 py-14 md:px-10 md:py-16">
      <div className="mx-auto flex w-full max-w-[80rem] flex-col gap-10 md:flex-row md:items-end md:justify-between">
        <div>
          {/* `brightness-0 invert` paints the near-black wordmark artwork bone
              for this page's ink ground — the same filter `SiteNavbar` uses in
              its transparent state, and the same `/crem-mark.png` the auth
              screens use. Not a link: there is nowhere else to go. */}
          <img src="/crem-mark.png" alt="CREM" className="h-6 w-auto brightness-0 invert" />
          <p className="mt-6 max-w-[38ch] text-[15px] leading-[1.6] text-[color:var(--pb-ash)]">
            A research platform for Indian real estate. Not open to the public
            yet — the wait list is how you hear first.
          </p>
        </div>

        <div className="flex flex-col items-start gap-5 md:items-end">
          <button
            type="button"
            onClick={onJoin}
            className="rounded-full border border-[color:var(--pb-line-strong)] px-6 py-3 font-mono text-[10.5px] uppercase tracking-[0.18em] text-[color:var(--pb-bone)] transition-colors hover:border-[color:var(--pb-bone)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--pb-bone)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--pb-film)]"
          >
            Join the wait list
          </button>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[color:var(--pb-ash-dim)]">
            © {year} CREM · All rights reserved
          </p>
        </div>
      </div>
    </footer>
  );
}
