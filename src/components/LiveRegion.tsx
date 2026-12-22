export default function LiveRegion({ message, sequence }: { message: string; sequence: number }) {
  return <p role="status" aria-atomic="true" className="live-region"><span key={sequence}>{message}</span></p>;
}
