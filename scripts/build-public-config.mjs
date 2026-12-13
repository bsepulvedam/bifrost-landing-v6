import {readFileSync,writeFileSync} from 'node:fs';
import {posix} from 'node:path';
import {publicFiles,mediaFiles} from './public-files.mjs';
const copies=new Map();
for(const path of publicFiles) {
  const dir=posix.dirname(path);
  if(!copies.has(dir)) copies.set(dir,[]);
  copies.get(dir).push(path);
}
const docker=`FROM nginx/nginx-unprivileged:stable-alpine AS prepare
USER root

${[...copies].map(([dir,paths])=>'COPY '+paths.join(' ')+' /srv/bifrost/'+(dir==='.'?'':dir+'/')).join('\n')}

RUN find /srv/bifrost -type f -name '*.html' -exec sed -i '/^[[:space:]]*<!-- review-local -->[[:space:]]*$/,/^[[:space:]]*<!-- \\/review-local -->[[:space:]]*$/d' {} +

FROM nginx/nginx-unprivileged:stable-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=prepare /srv/bifrost/ /srv/bifrost/
EXPOSE 8080
`;
const ignore=['**','!Dockerfile',...publicFiles.map(p=>'!'+p),'!deploy/nginx.conf'].join('\n')+'\n';
const nginx=readFileSync('deploy/nginx.conf','utf8').replace(/\r\n/g,'\n').replace(/    # media:approved\n[\s\S]*?    # \/media:approved/,
  '    # media:approved\n'+mediaFiles.map(path=>'    location = /'+path+' { try_files $uri =404; }').join('\n')+'\n    # /media:approved');
for(const [path,content] of [['Dockerfile',docker],['.dockerignore',ignore],['deploy/nginx.conf',nginx]]) {
  if(process.argv.includes('--check')) {
    if(readFileSync(path,'utf8').replace(/\r\n/g,'\n')!==content) {console.error(path+': ejecutar node scripts/build-public-config.mjs');process.exitCode=1;}
  } else writeFileSync(path,content);
}
