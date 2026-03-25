# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
# Bot or Not: Bomb Squad

Bot or Not: Bomb Squad is a cyber-themed authentication web app where users must first log in and then prove they are human by completing a bomb diffusal challenge.

After successful authentication, the user is redirected to an interactive bomb diffuser game. If the bomb is defused, access is granted and the user is taken to the final command-center dashboard. If the bomb fails, the app shows a failure popup with custom sound and image feedback.

## Concept

Traditional login is only the first layer.

This project adds a second human-verification step:
1. User enters valid credentials
2. A bomb diffuser game opens
3. The user must solve random clues using switches, keypad, and wires
4. If successful, the system marks the user as human

## Features

- Cyberpunk-style homepage
- Custom login portal
- Custom registration portal with:
  - falling character physics
  - phone slider input
  - keyboard/slider toggle
  - advanced tilt mode
- Built-in local authentication
- Random bomb diffuser puzzle generation
- 3D-style bomb interaction using React Three Fiber
- Random switch, keypad, and wire clues
- 5-minute bomb timer
- Tick-tick bomb sound during active diffusal
- Custom fail popup with image and sound
- Post-defusal command-center dashboard

## Built-In Demo Credentials

Use any of the following credentials to log in:

- Username: `Monik`
  Email: `monik389885@gmail.com`
  Password: `12345678`

- Username: `Munif`
  Email: `munifparwez@gmail.com`
  Password: `12345678`

- Username: `Mohan`
  Email: `mohantlmanu06@gmail.com`
  Password: `12345678`

- Username: `Mithu`
  Email: `mithumohan00@gmail.com`
  Password: `12345678`

You can log in using either username or email with the password.

## Tech Stack

- React
- React Three Fiber
- Drei
- Three.js
- CSS
- Matter.js (CDN, used in registration portal)
- JavaScript

## Project Flow

### 1. Home Page
The landing page introduces the Bot or Not system with a futuristic UI.

### 2. Login Page
The user enters credentials.

### 3. Bomb Diffuser Verification
After login, the bomb game opens.
The player must:
- set the correct switch combination
- enter the correct keypad code
- cut the correct wire

Each login session generates a different puzzle.

### 4. Result
- Success: human verified, command center opens
- Failure: popup appears with fail image and sound

## Folder Structure

```bash
bomb-game/
├── public/
│   ├── diffused-failed2.jpeg
│   ├── fahhhhh.mp3.mpeg
│   └── models/
├── src/
│   ├── App.js
│   ├── App.css
│   ├── index.js
│   └── ...
├── package.json
└── README.md

