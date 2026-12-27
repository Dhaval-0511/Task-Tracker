import next from 'eslint-config-next/core-web-vitals'
export default [...next,{ignores:['frontend/.next/**','.local/**']},{settings:{next:{rootDir:'frontend/'}},rules:{'react-hooks/set-state-in-effect':'off'}}]
