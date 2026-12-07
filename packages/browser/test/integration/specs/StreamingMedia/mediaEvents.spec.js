/*
Copyright 2025 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

import { test, expect, describe } from "../../helpers/testsSetup/extend.js";
import {
  mediaSessionHandler,
  mediaEventHandler,
} from "../../helpers/mswjs/handlers.js";
import alloyConfig from "../../helpers/alloy/config.js";

const streamingMediaConfig = {
  ...alloyConfig,
  streamingMedia: {
    channel: "test channel",
    playerName: "test player",
  },
};

const getEventFromCall = (call, eventType) => {
  return call.request.body.events.find((event) => {
    return event.xdm?.eventType === eventType;
  });
};

describe("Streaming Media Events", () => {
  test("media events include timestamps without inheriting persistent identities", async ({
    alloy,
    worker,
    networkRecorder,
  }) => {
    worker.use(mediaSessionHandler, mediaEventHandler);

    await alloy("configure", streamingMediaConfig);
    await alloy("setIdentity", {
      namespace: "CRMID",
      identities: [{ id: "customer", primaryPriority: 1 }],
    });

    await alloy("createMediaSession", {
      playerId: "player1",
      xdm: {
        mediaCollection: {
          sessionDetails: {
            length: 60,
            contentType: "VOD",
            name: "test video",
          },
        },
      },
      getPlayerDetails: () => ({
        playhead: 10,
        qoeDataDetails: {
          bitrate: 1000,
          droppedFrames: 0,
          framesPerSecond: 30,
          timeToStart: 100,
        },
      }),
    });

    const sessionCalls = await networkRecorder.findCalls(/edge\.adobedc\.net/);
    expect(sessionCalls.length).toBeGreaterThan(0);
    const sessionCall = sessionCalls.find((call) => {
      return getEventFromCall(call, "media.sessionStart");
    });
    expect(sessionCall).toBeDefined();
    const sessionStartEvent = getEventFromCall(
      sessionCall,
      "media.sessionStart",
    );
    expect(sessionStartEvent).toBeDefined();
    expect(sessionStartEvent.xdm.timestamp).toBeDefined();
    expect(sessionStartEvent.xdm.eventType).toBe("media.sessionStart");
    expect(sessionStartEvent.xdm.identityMap).toBeUndefined();

    await alloy("sendMediaEvent", {
      playerId: "player1",
      xdm: {
        eventType: "media.play",
      },
    });

    const mediaEventCalls = await networkRecorder.findCalls(/\/va\//);
    expect(mediaEventCalls.length).toBeGreaterThan(0);

    const playCall = mediaEventCalls.find((call) => {
      return getEventFromCall(call, "media.play");
    });
    expect(playCall).toBeDefined();
    const playEvent = getEventFromCall(playCall, "media.play");
    expect(playEvent).toBeDefined();
    expect(playEvent.xdm.timestamp).toBeDefined();
    expect(playEvent.xdm.eventType).toBe("media.play");
    expect(playEvent.xdm.identityMap).toBeUndefined();

    await alloy("sendMediaEvent", {
      playerId: "player1",
      xdm: {
        eventType: "media.sessionComplete",
      },
    });
  });

  test("with serverSideTimestamp, the session start leaves the timestamp out and media events keep it", async ({
    alloy,
    worker,
    networkRecorder,
  }) => {
    worker.use(mediaSessionHandler, mediaEventHandler);

    await alloy("configure", {
      ...streamingMediaConfig,
      context: ["serverSideTimestamp"],
    });
    await alloy("createMediaSession", {
      playerId: "player1",
      xdm: {
        mediaCollection: {
          sessionDetails: {
            length: 60,
            contentType: "VOD",
            name: "test video",
          },
        },
      },
      getPlayerDetails: () => ({ playhead: 10 }),
    });
    await alloy("sendMediaEvent", {
      playerId: "player1",
      xdm: { eventType: "media.play" },
    });
    // End the session before asserting: an open session keeps pinging after
    // the test, when the mocks are gone, and Edge rejects the mocked session ID.
    await alloy("sendMediaEvent", {
      playerId: "player1",
      xdm: { eventType: "media.sessionComplete" },
    });

    const sessionCall = (
      await networkRecorder.findCalls(/edge\.adobedc\.net\/ee\/.*interact/)
    ).find((call) => getEventFromCall(call, "media.sessionStart"));
    expect(
      getEventFromCall(sessionCall, "media.sessionStart").xdm,
    ).not.toHaveProperty("timestamp");

    const playCall = (await networkRecorder.findCalls(/\/va\//)).find((call) =>
      getEventFromCall(call, "media.play"),
    );
    expect(getEventFromCall(playCall, "media.play").xdm.timestamp).toMatch(
      /^\d{4}-\d{2}-\d{2}T/,
    );
  });
});
