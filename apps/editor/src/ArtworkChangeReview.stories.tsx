import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { ArtworkChangeReview } from "./ArtworkChangeReview";
import { artworkReviewFixture } from "./artworkReviewFixtures";
import "./storyCreation.css";
const meta = { title: "Editor/Artwork change review" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
function Example({
  pending = false,
  error = "",
  empty = false,
  loading = false,
  narrow = false,
}: {
  pending?: boolean;
  error?: string;
  empty?: boolean;
  loading?: boolean;
  narrow?: boolean;
}) {
  const { source, job: initial } = artworkReviewFixture();
  const [job, setJob] = useState(() => ({
    ...initial,
    artworkChanges: {
      ...initial.artworkChanges!,
      selectedIds: empty ? [] : initial.artworkChanges!.selectedIds,
    },
  }));
  return (
    <div style={{ maxWidth: narrow ? 390 : 960 }}>
      <ArtworkChangeReview
        job={job}
        source={loading ? null : source}
        pending={pending}
        error={error}
        onSelect={(selectedIds) =>
          setJob({
            ...job,
            artworkChanges: { ...job.artworkChanges!, selectedIds },
          })
        }
      />
    </div>
  );
}
export const BeforeAndAfter: Story = { render: () => <Example /> };
export const SelectionPending: Story = { render: () => <Example pending /> };
export const EmptySelection: Story = { render: () => <Example empty /> };
export const SourceLoading: Story = { render: () => <Example loading /> };
export const PreviewError: Story = {
  render: () => (
    <Example error="The source image changed. Reload the review before applying." />
  ),
};
export const Narrow: Story = { render: () => <Example narrow /> };
