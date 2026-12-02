/// <reference types="vite/client" />

import "./FloralHeroArtwork.css";

const roseArtworkUrl = `${import.meta.env.BASE_URL}images/hero-roses.webp`;

export function FloralHeroArtwork() {
  return (
    <figure className="floral-hero-artwork" data-moment="picture-develops">
      <div className="floral-hero-bloom">
        <img
          src={roseArtworkUrl}
          alt="Deep red roses arranged in a matte black vase"
          width={930}
          height={1028}
          fetchPriority="high"
          decoding="async"
          draggable={false}
        />
      </div>
    </figure>
  );
}
