# Webbie Social Art Factory

Created by **[Creative Owls](https://github.com/CreativeOwls)** for Webbie Social.

Webbie Social Art Factory is a solo, browser-based 3D art gallery for exploring how people see, feel, and communicate through art. Players can wander an endless exhibition or curate one of their own in West Hall, The Foundry, or the Glasshouse.

![The Webbie Social Art Factory lobby](preview.png)

## Educational purpose

The game offers a setting for practicing social and emotional learning (SEL) through looking, choosing, and reflecting. A learner can start with a color or shape that catches their eye, name the feeling it brings up, and decide how to share that experience with someone else. The distance and discovery counters track play. They do not measure emotional development.

### A ten-minute gallery activity

1. **Notice.** Spend two minutes in Endless Walk. Choose a work that changes your mood. What detail caught your attention? Which word describes the feeling?
2. **Choose.** In Curator Studio, hang two works beside one another. Try moving one to a different frame. How does the pairing change the story? This gives learners a concrete decision to make and revise.
3. **Consider another perspective.** Imagine a visitor who reads the same pair differently. What might they notice first? What question could you ask to understand their response?
4. **Reflect or share.** Give the exhibition a title and explain one choice. Learners can write privately, discuss with a partner outside the game, or pass. The activity works with the included art, so a personal image or disclosure is optional.

## Play

Open **index.html** in a modern browser. The standalone build includes the artwork, interface, and renderer. Choose a venue in the lobby and customize your character in Avatar Studio.

| Action | Control |
| --- | --- |
| Move and run | WASD or up/down arrows; hold Shift to run |
| Look around | Drag the scene or use left/right arrows |
| View, pick up, or hang a work | E |
| Auto-walk or change camera | R or C |
| Pause | Escape |

On a touchscreen, use the direction pad and onscreen actions. To exhibit your own image, choose **Curator Studio → Art rack → Import your artwork**, select a JPEG, PNG, or WebP, approach a frame, and hang it. Imports, installations, appearance, and progress are saved in browser storage on that device. Clearing site data clears that exhibition.

## Project scope

This MVP runs solo. The companion panel introduces a possible future virtual visitor. Creator accounts, a live Webbie Social artwork API, and conversational visitors are future work. The current build is silent.

## Build and deployment

The repository includes the standalone game, TypeScript sources in **src/**, and bundled visual assets in **assets/**. With Node.js installed, run:

```sh
npm install
npm run build
```

The build writes **index.html** at the repository root. GitHub Pages can serve it directly from the **main** branch and **/(root)**. No backend or API key is required.

## Credits

Project creator: **Creative Owls**. The official Webbie Social mark and palette come from the [Webbie Social brand kit](https://webbiesocial.com/brand-kit). The twelve built-in works were created for this prototype and use fictional gallery artist credits.
