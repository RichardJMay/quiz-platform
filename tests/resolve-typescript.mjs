// Match the extensionless relative imports used by Next in the progress modules.
// Registered only in the two test processes that need it.
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context)
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND' || !/^(?:\.{1,2}\/)+(?:[\w-]+\/)*[\w-]+$/.test(specifier)) throw error
    return nextResolve(specifier + '.ts', context)
  }
}
