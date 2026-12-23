# Build the site first (npm run build), then this image only serves it. Secrets come from the environment at run time.
FROM node:22-alpine
WORKDIR /app
COPY package.json server.mjs ./
COPY core ./core
COPY generated ./generated
COPY site ./site
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
USER node
EXPOSE 8080
# Embassy sites send headers larger than Node's default limit; without this their alerts cannot be read.
CMD ["node", "--max-http-header-size=65536", "server.mjs"]
