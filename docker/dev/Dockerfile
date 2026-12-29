# Use the official Node.js image as our base
FROM node:20

# Set the working directory inside the container
WORKDIR /usr/src/app

# Copy package.json and package-lock.json first to leverage Docker cache
COPY package.json package-lock.json ./

# Install app dependencies
RUN npm ci --ignore-scripts && npm cache clean --force

# Copy only the files needed to run the development server
COPY tsconfig.json ./tsconfig.json
COPY src ./src

# Expose the port the app will run on
EXPOSE 5002

# The command to run our app
CMD ["npm", "run", "dev"]
