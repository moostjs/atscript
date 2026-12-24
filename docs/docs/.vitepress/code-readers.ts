// The model of the home page says who reads each of its lines, in a comment at the end of the line
// (`// db form`). In a fence with the word `readers` the comment becomes one dot for each reader, and
// the line can be lit up by `[data-for~='db']`. An annotation gets the class `anno`.
import type { MarkdownOptions } from 'vitepress'

type Transformer = NonNullable<MarkdownOptions['codeTransformers']>[number]
type Code = Parameters<NonNullable<Transformer['code']>>[0]
type Child = Code['children'][number]
type Element = Extract<Child, { type: 'element' }>

function textOf(node: Child): string {
  if (node.type === 'text') {
    return node.value
  }
  return 'children' in node ? node.children.map(textOf).join('') : ''
}

/** Takes the last characters off a line, wherever its tokens end. */
function cutEnd(node: Element, count: number): number {
  let left = count
  for (const child of node.children.toReversed()) {
    if (!left) {
      break
    }
    if (child.type === 'text') {
      const length = Math.min(left, child.value.length)
      child.value = child.value.slice(0, child.value.length - length)
      left -= length
    } else if (child.type === 'element') {
      left = cutEnd(child, left)
    }
  }
  return left
}

export const codeReaders: Transformer = {
  name: 'home:readers',
  code(node) {
    if (!(this.options.meta?.__raw ?? '').split(/\s+/u).includes('readers')) {
      return
    }
    for (const line of node.children) {
      if (line.type !== 'element') {
        continue
      }
      for (const token of line.children) {
        if (token.type === 'element' && /^\s*@/u.test(textOf(token))) {
          token.properties.class = 'anno'
        }
      }
      const [comment, names] = /\s*\/\/ ([a-z ]+)$/u.exec(textOf(line)) ?? []
      if (!comment || !names) {
        continue
      }
      cutEnd(line, comment.length)
      line.properties['data-for'] = names
      const dots = names.split(' ').map((name): Element => ({
        type: 'element',
        tagName: 'i',
        properties: { class: `dot ${name}` },
        children: [],
      }))
      line.children.push({
        type: 'element',
        tagName: 'span',
        properties: { class: 'dots' },
        children: dots,
      })
    }
  },
}
