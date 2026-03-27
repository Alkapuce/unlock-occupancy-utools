export default function RuntimeBadge({ label, value, tone = "default" }) {
  return (
    <div className={`runtime-badge runtime-badge-${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
