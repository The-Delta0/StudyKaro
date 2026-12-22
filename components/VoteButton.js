"use client";
import { useOptimistic, useTransition } from "react";
import { ThumbsUp } from "lucide-react";
import { toggleVote } from "@/app/actions";

export default function VoteButton({ fileId, voted, count }) {
  const [state, setState] = useOptimistic({ voted, count });
  const [, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={state.voted}
      onClick={() =>
        start(async () => {
          setState({ voted: !state.voted, count: state.count + (state.voted ? -1 : 1) });
          await toggleVote(fileId);
        })
      }
      className={state.voted ? "btn border border-ink bg-hi text-[#211f1b]" : "btn-ghost"}
    >
      <ThumbsUp size={16} className={state.voted ? "fill-current" : ""} /> {state.count} {state.voted ? "Upvoted" : "Upvote"}
    </button>
  );
}
