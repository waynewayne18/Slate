import { useLayoutEffect, useState, type RefObject } from "react";

/** Widths where the notes keep a comfortable line: with the tutor beside them, and with the list of sections too. */
const TWO = 1000, THREE = 1360;

/**
 * How many columns fit in `page`. The window can't tell, because a locked sidebar takes some of it.
 * It also keeps --above on the page: how far down the page starts, so a column can end where the window does.
 */
export function useColumns(page: RefObject<HTMLElement | null>): 1 | 2 | 3 {
  const [columns, setColumns] = useState<1 | 2 | 3>(1);
  useLayoutEffect(() => {
    const element = page.current!;
    const measure = () => {
      const width = element.clientWidth;
      setColumns(width >= THREE ? 3 : width >= TWO ? 2 : 1);
      element.style.setProperty("--above", `${element.getBoundingClientRect().top + scrollY}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    // The parent changes size when a message appears above this page.
    observer.observe(element.parentElement!);
    return () => observer.disconnect();
  }, [page]);
  return columns;
}
