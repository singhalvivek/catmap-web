// SectionHeading — shared heading block for the home page sections
type Props = {
  title: string;
  note?: string;
};

export default function SectionHeading({ title, note }: Props) {
  return (
    <div>
      <h2 className="display nk-h2">{title}</h2>
      {note && <p className="nk-note">{note}</p>}
    </div>
  );
}
