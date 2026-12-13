// Retire direct links to the old standalone teaching previews.
export function GET() {
  return new Response('Coming soon',{status:404,headers:{'Cache-Control':'no-store'}})
}
