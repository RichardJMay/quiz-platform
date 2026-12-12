import LearningHome from '../LearningHome'

export default async function CategoryPage({ searchParams }: {
  searchParams: Promise<{ id?: string | string[] }>
}) {
  const { id } = await searchParams
  return <LearningHome areaId={typeof id === 'string' && id ? id : 'missing'} />
}
