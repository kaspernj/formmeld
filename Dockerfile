ARG NODE_VERSION=22
FROM node:${NODE_VERSION}-alpine

WORKDIR /workspace

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

CMD ["npm", "test"]
