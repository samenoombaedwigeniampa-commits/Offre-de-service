# À construire depuis le dossier « clinique »
FROM node:22-slim
WORKDIR /clinique/serveur
COPY index.html ma-clinique.html /clinique/
COPY serveur/server.js serveur/regles.js ./
COPY serveur/public ./public
RUN mkdir -p /donnees && chown node:node /donnees
ENV DONNEES=/donnees PORT=3000 NODE_NO_WARNINGS=1
VOLUME /donnees
USER node
EXPOSE 3000
HEALTHCHECK CMD node -e "fetch('http://127.0.0.1:3000/sante').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node","server.js"]
