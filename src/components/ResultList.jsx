export default function ResultList({ title, items, renderKey, renderItem }) {
  if (!items?.length) {
    return null;
  }

  return (
    <section className="result-group">
      <h3>{title}</h3>
      <ul className="result-list">
        {items.map((item) => (
          <li key={renderKey(item)}>{renderItem(item)}</li>
        ))}
      </ul>
    </section>
  );
}
