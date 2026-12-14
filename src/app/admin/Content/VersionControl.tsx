import { Content } from "@/types/types";
import { useContentHistory } from "@/lib/hooks";

interface Props {
  content: Content;
  handleClick: (file: string, index: number) => void;
}

export default function VersionControl(props: Props) {
  const { content, handleClick } = props;
  const { data: contentHistory = [] } = useContentHistory(content);
  return (
    <div className="flex flex-col">
      {contentHistory.length === 0 ? (
        <p className="p-2 text-sm text-dvrpc-gray-3">No history available</p>
      ) : (
        contentHistory.map((item, i) => {
          return (
            <button
              key={i}
              onClick={() => handleClick(item.file, i)}
              className="rounded px-3 py-2 text-left text-sm transition hover:bg-dvrpc-gray-6 focus:bg-dvrpc-gray-6"
            >
              {`${new Date(item.updated_at).toLocaleString()}${
                i == 0 ? " (Current)" : ""
              }`}
              <br />
              {`Edited by: ${item.last_edited_by}`}
            </button>
          );
        })
      )}
    </div>
  );
}
