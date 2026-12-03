# Five-second first-visit test: finding the original debate

Status: ready to run with first-time visitors; no participant results have been collected. Automated link checks confirm destinations and behavior, not whether people notice them.

## Purpose and page

Find out whether a newcomer notices how to check what a speaker actually said. Use the [Craig–O’Connor assessment](https://slugfester.com/debate/craig-oconnor-god-debate-2026/). Test the normal page, without highlighting or moving any links. Record the deployed commit from the [deployment marker](https://slugfester.com/_slugfester-deployment.json) so later comparisons use a known version.

Use people who have not visited Slugfester before. Start with five on phones and five on computers, and report the groups separately. These small groups can reveal problems; they cannot establish a reliable percentage for all visitors. Do not describe the study as a video-link test before the recall questions.

## Run the test

1. Before showing the page, say: “You’ll see a debate-assessment page for five seconds. Look at it as you normally would. Then I’ll ask what you remember. We’re testing the page, not you.”
2. Load the page privately, at the top, and wait for its title and scores to appear. Reveal it and start a five-second timer. Allow normal scrolling. Hide the page when the timer ends. Exclude loading time and note interruptions; an interrupted attempt is not a valid first impression.
3. Ask: “What do you remember being able to do on that page?” Record the answer verbatim before asking anything about sources. Do not suggest an answer or give feedback yet.
4. Then ask: “Did you notice a way to check what a speaker actually said? If so, where would you go?” Record the answer verbatim. Distinguish spontaneous recall in step 3 from recognition after this prompt.
5. Restore the page at the top and say: “Show me how you would watch the original debate.” Start a separate timer. Record the first click, time to a correct link, whether scrolling was needed, and whether the link was visible in the original five seconds. Stop at 30 seconds or if the person gives up; do not help during the timed attempt.
6. After recording that result, ask: “Can you go to the part of the video for one quoted contribution?” Record whether they find a timestamp, the time taken, and whether they expected it to open the right moment in the video. Keep this result separate from finding the full debate.
7. Finally ask: “What wording or placement would have made that easier?” Explain that the main button opens the full YouTube debate and that timestamps open particular moments. Check that the video plays and the selected moment matches; record unavailable videos or consent/sign-in barriers separately from discovery problems.

Do not run the same first-impression condition twice with one person. A second viewing is already informed by the first. Offer an untimed task for anyone who needs it, including assistive-technology users; report it separately rather than treating the five-second limit as an accessibility standard.

## Record and interpret

Use anonymous participant codes, not names or contact details. Record only with the person’s agreement. Keep any actual participant notes out of this public repository. The companion CSV is an empty worksheet, not a set of results.

Report counts separately for each device group:

- Spontaneously mentioned watching/checking the original source, out of valid five-second attempts.
- Identified the source after the explicit prompt, out of valid attempts.
- Found the correct full-video link without help, and time taken.
- Found and understood a timestamp link without help, and time taken.
- Video unavailable or blocked, separate from failure to find the link.

Also report wrong first clicks, visibility without scrolling, and comments in the participants’ own words. A visible, working link is not evidence that newcomers notice it. A failure caused by the button being below the first phone screen suggests a placement issue; a visible button that people misinterpret suggests a wording issue.

If a change is needed, change one thing at a time—for example, “Open YouTube source” to “Watch the original debate”—and repeat with new people on the same device sizes. Do not compare an improved version with repeat visitors against an original version with newcomers.

## Related changes

The [Craig–Nugent page](https://slugfester.com/debate/craig-nugent-god-existence-2017/) now explains that its charts count debate assessments, labels the score and count axes, and calls out the one-assessment limit. Its 30-to-1 sample difference was the focus of the [chart-label feedback](https://www.reddit.com/r/design_critiques/comments/1y8irkc/comment/19te5j63qqpz5/).

The [Dillahunty–Ten Bruggencate page](https://slugfester.com/debate/dillahunty-ten-bruggencate-reasonable-god-2014/) adds one sentence per side under “Biggest gaps at a glance,” based on the existing overall weaknesses. This is an edited reading aid, not a new assessment or an automatic ranking of weaknesses by score.
