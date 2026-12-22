"use client";
import { useOptimistic, useTransition } from "react";
import { Star } from "lucide-react";
import { toggleFavourite } from "@/app/actions";

export default function FavouriteButton({ folderId, initial }) {
  const [fav, setFav] = useOptimistic(initial);
  const [, start] = useTransition();
  return (
    <button
      type="button"
      onClick={() => start(async () => { setFav(!fav); await toggleFavourite(folderId); })}
      className="btn-ghost"
      aria-pressed={fav}
    >
      <Star size={16} className={fav ? "fill-amber-400 text-amber-400" : ""} /> {fav ? "Favourited" : "Favourite"}
    </button>
  );
}
