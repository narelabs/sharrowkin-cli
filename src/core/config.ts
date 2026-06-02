import Conf from 'conf'

interface Config {
  model:   string
  baseUrl: string
  apiKey:  string
}

const conf = new Conf<Config>({
  projectName: 'sharrowkin-cli',
  defaults: {
    model:   'kr/claude-sonnet-4-7',
    baseUrl: 'https://cc.freemodel.dev',
    apiKey:  '',
  },
})

export const getConfig  = () => conf.store
export const setConfig  = (k: keyof Config, v: string) => conf.set(k, v)
