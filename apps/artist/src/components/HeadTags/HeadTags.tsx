import {createElement} from 'react';
import type {HeadTagElement} from '../../content/head-tags';

export function HeadTags({elements}: {elements: HeadTagElement[]}) {
  if (elements.length === 0) return null;

  return (
    <>
      {elements.map((element) => {
        const props: Record<string, unknown> = {
          ...element.props,
          key: element.id,
        };
        if (element.content !== undefined) {
          props.dangerouslySetInnerHTML = {__html: element.content};
        }
        return createElement(element.tag, props);
      })}
    </>
  );
}
