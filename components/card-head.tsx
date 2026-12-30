/** The top of a card: its title, a line about it, and anything that goes on the right. */
export function CardHead({ title, note, children }: { title: React.ReactNode; note?: React.ReactNode; children?: React.ReactNode }) {
  return <div className="card-head">{note ? <div><h2>{title}</h2><p>{note}</p></div> : <h2>{title}</h2>}{children}</div>;
}
