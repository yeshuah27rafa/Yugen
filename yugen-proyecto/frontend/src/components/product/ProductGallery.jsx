// components/product/ProductGallery.jsx
// Galería del producto: muestra la imagen seleccionada y miniaturas cuando hay más de una.
import { useEffect, useRef, useState } from "react";
import ProductImage from "../art/ProductImage.jsx";

export default function ProductGallery({ images, name, product }) {
  const list = images || [];
  const mainIndex = Math.max(0, list.findIndex((image) => image.isMain === true));
  const [selected, setSelected] = useState(mainIndex);
  const touchStartX = useRef(null);

  useEffect(() => { setSelected(mainIndex); }, [product?._id, mainIndex]);

  function showPrevious() {
    setSelected((currentIndex) => (currentIndex - 1 + list.length) % list.length);
  }

  function showNext() {
    setSelected((currentIndex) => (currentIndex + 1) % list.length);
  }

  function handleTouchStart(event) {
    touchStartX.current = event.touches.length === 1 ? event.touches[0].clientX : null;
  }

  function handleTouchEnd(event) {
    if (touchStartX.current === null || event.changedTouches.length !== 1 || list.length < 2) return;
    const distance = event.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(distance) < 42) return;
    if (distance < 0) showNext();
    else showPrevious();
  }

  if (list.length === 0) {
    return <div className="gallery__main"><ProductImage image={null} product={product} /></div>;
  }

  const current = list[selected] || list[0];

  return (
    <figure className="gallery">
      <div className="gallery__main" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        <ProductImage image={current} product={product} eager />
        {list.length > 1 ? (
          <div className="gallery__arrows">
            <button type="button" className="gallery__arrow gallery__arrow--previous" onClick={showPrevious} aria-label="Ver imagen anterior">‹</button>
            <button type="button" className="gallery__arrow gallery__arrow--next" onClick={showNext} aria-label="Ver imagen siguiente">›</button>
          </div>
        ) : null}
      </div>
      {list.length > 1 ? (
        <ul className="gallery__thumbs" aria-label="Imágenes del producto">
          {list.map((image, index) => (
            <li key={`${image.url}-${index}`}>
              <button
                type="button"
                aria-label={`Ver imagen ${index + 1}`}
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
              >
                <ProductImage image={Object.assign({}, image, { alt: "" })} product={product} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </figure>
  );
}
