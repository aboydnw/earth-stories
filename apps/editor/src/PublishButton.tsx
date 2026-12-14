import { Export } from "@phosphor-icons/react";
import { ActionButton } from "@earth-stories/ui";

export function PublishButton({
  disabled = false,
  subdued = false,
  onPublish,
}: {
  disabled?: boolean;
  subdued?: boolean;
  onPublish: () => void;
}) {
  return (
    <ActionButton
      className="publish-action"
      type="button"
      variant={subdued ? "surface" : "solid"}
      disabled={disabled}
      onClick={onPublish}
    >
      <Export size={17} /> Publish
    </ActionButton>
  );
}
