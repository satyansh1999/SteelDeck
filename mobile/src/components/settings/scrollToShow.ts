import type { HostInstance, ScrollViewInstance } from 'react-native';

const SPACE = 16;

/** Scrolls the page just so far that the lower end of `view` is in it. Does nothing if it is already. */
export function scrollToShow(view: HostInstance | null, page: ScrollViewInstance | null | undefined): void {
  const content = page?.getInnerViewRef() as HostInstance | null | undefined;
  const frame = page?.getNativeScrollRef() as HostInstance | null | undefined;
  if (!view || !page || !content || !frame) return;
  frame.measureInWindow((_x, top, _width, height) => {
    content.measureInWindow((_cx, contentTop) => {
      view.measureInWindow((_vx, y, _w, h) => {
        const below = y + h + SPACE - (top + height);
        if (below > 0) page.scrollTo({ y: top - contentTop + below, animated: true });
      });
    });
  });
}
