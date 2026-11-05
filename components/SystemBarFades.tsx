/** These overlays blend page content into the real, still-visible phone controls. */
export function SystemBarFades() {
  return (
    <div aria-hidden="true" className="system-bar-fades">
      <div className="system-status-fade" />
      <div className="system-navigation-fade" />
    </div>
  );
}
