export default function StatusChip({ status }) {
  if (status === "pending") return <span className="stamp stamp-amber">In review</span>;
  if (status === "rejected") return <span className="stamp stamp-red">Not allowed</span>;
  if (status === "uploading") return <span className="stamp stamp-grey">Uploading</span>;
  return null;
}
