import { policyBlocks, policyInline } from "../../shared/policy";
function Inline({ text }) {
  return policyInline(text).map((part, index) =>
    part.type === "strong" ? (
      <strong key={index}>{part.text}</strong>
    ) : part.type === "link" ? (
      <a key={index} href={part.href} rel="noopener noreferrer">
        {part.text}
      </a>
    ) : (
      part.text
    ),
  );
}
export default function PolicyContent({ text, skipTitle = false }) {
  return (
    <div className="policy-content">
      {policyBlocks(text, skipTitle).map((block, index) => {
        if (block.type === "heading") {
          const Heading = "h" + block.level;
          return (
            <Heading key={index}>
              <Inline text={block.text} />
            </Heading>
          );
        }
        if (block.type === "list")
          return (
            <ul key={index}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>
                  <Inline text={item} />
                </li>
              ))}
            </ul>
          );
        return (
          <p key={index}>
            <Inline text={block.text} />
          </p>
        );
      })}
    </div>
  );
}
