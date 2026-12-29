/** Fixed animated aurora + grain behind every page. Colours follow the current --brand variables. */
export function Aurora() {
  return (
    <div className="aurora" aria-hidden>
      <span className="a1" /><span className="a2" /><span className="a3" /><span className="noise" />
    </div>
  );
}
