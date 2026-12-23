// biome-ignore-all format: 由脚本生成，逐瓦片保持紧凑排版。
/**
 * 历代疆域编年页的陆地掩模（Natural Earth 1:10m land，公有领域；抽稀容差 0.008°）。
 *
 * 由 `scripts/extract-land-mask.mjs` 离线生成：只保留东亚—东南亚北部（排除日本、
 * 济州、对马与中南半岛南部），按 6° 瓦片切开。疆域与掩模求交后，沿海边界
 * 在任何缩放级别都贴合卫星底图的真实岸线，不再越过海岸线。
 *
 * 瓦片坐标：col = floor((经度 − 72) / 6)，row = floor((纬度 − 12) / 6)，
 * 共 13 × 8 格（经度 72–150，纬度 12–60）。
 * kind：0 = 整格陆地（疆域无需裁剪），1 = 部分陆地（含岸线或裁剪边界），缺项 = 无陆地面。
 * payload：环数，随后每环依次为「点数、首点经纬度、后续各点的经纬度差分」，
 * 数值 × 10000 取整后做 zigzag varint，每字符 5 位数据 + 1 位续接位。
 * 解码见 `territory-coastline.ts` 的 `decodeLandRings`。
 */
export const LAND_MASK_ORIGIN: readonly [number, number] = [72, 12];
export const LAND_MASK_TILE = 6;
export const LAND_MASK_COLS = 13;
export const LAND_MASK_ROWS = 8;

/** [col, row, kind, payload]，按 row、col 升序。 */
export const LAND_MASK_TILES: ReadonlyArray<readonly [number, number, number, string]> = [
  [4, 0, 1,
    "4m4mfmx1ewy9yMhMwHgIy1iQw70a5bDZ5bKoKCd1ck1ZBcDm5mKjRf20a8uD-4r2e8o9cDpE0YHiQi4kW1uD0tAfJuAzKxIh" +
    "5a5bJuD00b7X70ChQa5ZDo1eJq4Z6e1Xl2dDnd1rFbDg9b4rDh3hCxKu8xIx2hEq9ViElZ1YVZMWBi1-Gja1uAb2_5v7k3Xj" +
    "1rB_6WNtZ2l4_PwLdo1jFpQuOxVc2fNgjo200Wvo1lyt200XsSc9u7sDpI0uAuDY9sKX90bDyC0Z6gJiGZ6yOu6tDbQtDc1d" +
    "9X8na2aD8kYpx1egm9q7xq1y3oi1fAoD",
  ],
  [5, 0, 1,
    "2s4Wce-1Wvi9Wcr300-yHdF5dDyH_Ju5iDz6n6HbDqBq6vIj9_PtD_8rDY20g7lR9pUsj1-GgIf7eLg7w6w7bX1v700r8sD0" +
    "0-Ce5jHd5h6qKY3gY1p9u1-Cvd3sq2b3_VxEiQdC0z4iIlRdGn8cOo8cDrDv7Z8w7a80d7cGbh2aA0aDcg1Bvb4kZ3h-2Wp2" +
    "jl1mz1tDh1oBqEY2oa1da2ig1Xx4ct3Za2md2_g1g-1t8p5z5q7kD0XKcb1zLaF-80fMsb1X7p4l7c6m7g80f8g60vQab2Ii" +
    "RoMkb1mPWDt9Y2e1w8v9W3_DkMlht20",
  ],
  [6, 0, 1,
    "8o4WizX2Wvi9yjE0XQuOo2qBb9iHdGbKi5dDX900mQ_AlQt7eDt80uD-30uHuDm4tD8lx1ge2Zu1os2pKsd1j6gX1ZMn1W7a" +
    "GXReHh7r3l2k4s80rPqPz7b3e7-3nPWp1t2oMW7-DwMs2c7X6W3iAaHa3f9mEr6W1X5_BZb1WKlKZKYIp6b3dCz5iA_4h5e8" +
    "z7vAm3hCxC_X1i9a4y4zEYRu9u3EqBe8h1m1cIeOo53a7XSg6jJd5tLgGt6v10bDrKm5_2yKkBwCy1vCYEv6bOua1h3kJt9m" +
    "4m4tAf5n5_A5A-yiY2qdj9i6pEqD0HuBt8h48WcgY2Wrk9-4bDY80c1eN8WwcY2axt9uZ1dRf1-KbMmE",
  ],
  [0, 1, 1,
    "28We-h1mktDWcr300mfT_br30",
  ],
  [1, 1, 1,
    "28Wkpl1mktDWcr300mfT_br30",
  ],
  [2, 1, 1,
    "4m1Wqep1mktDytf30_Dy7g9sCc700rCo600wBy5vBx5x7y_20h7eX1q70q4dX1gW800glM_9q8ZF0qFoCzG00oCkQ00ku5_b" +
    "r30Acrus1srnEuDb4c5Y6b5k7tD0",
  ],
  [3, 1, 1,
    "Mu5Wwzs1mktDkxB0t2y7xA0qEsCxo1cJrDaG0q_1xFk2yFY4f9q8eI0Y4rVZ6rCoKd1ZGX5i2Xc1g90k4sCe9rCeIe4sDtCm" +
    "Rd1w5Za1ua20lCy7Z7kJm6eVbq1i_1i5sCwC0qHfPy900l7tD00v6uDq10x5w8y5z1sVhY1mR0hHdKv3bCsCc2gPd7qCxi1i" +
    "BcZ1g15sCjIePv2X5tDY5uDu70-AtD0uDsMxUyLl3WJ_Bg6n8sJtD0k9wUWIY60aBuD3qKoEq1-I-I-7a3gHlIqCb5yIZGz5" +
    "l4sGjRsCzs1k3tDWNtDi3nKkMpKo2jMgGZ3qCx1rOx6iIvId6-4oCjKkNjW1u1lMaAfd1ee1h80v1ub1bJoGcAWwzs1WpkEY" +
    "EnCkD0tDpCcF0y2nCmGnCt3pCiA00_7tD00v6YFe2kClVYJd6i8s70_8qK-9oKp4mRbScf1VjRd40hA-q1pA0nCkTjHcf1fE" +
    "uDlFsDyBuDpG0wCuD_6aAi8f5wb1nIn8d9o8cF0-1cPyAqC_4--1vf10uAa5p1k7w6p8qd1q80e6tD0uDqEs8nExHxIs1nCW" +
    "FpCl7f6g9nCf9_6x6vUaAf64bPwCpCeB00d7tD00x7uDo2uDpC0_6tD00p5uD0q3pCp3xUtD00z6g7rn3cBno1W9jIsD0y6l" +
    "JqKl6yLjVr4_b1eA00b8tD00_6YFm2cQbw1sDo70z7ef1n8cf1pe1-X1zIeSdX1wX10x3y7kCo8gL8wSkGr2W8o3Z7c9oOrD" +
    "0sDo1UxByHmLg1gCbCsLZLg8h4y7g5X8g9q3tCYGlB4e8m1m2oB-DlJeGsY1iW2u4zTiDg2m9wp1rSo7uDfCsKm9e9o1g9o5" +
    "Eq5v6-23k1-Dy6Is8sX1Z8YBu7z8d1i3e3o4s7z1e6v4o4sDd2rFxBg7r3E_1f5sCb1n7Ch1xe1XDw1h4vAf5v2f9c7d1l9z" +
    "5t8-Fl4kCfPcAVlANEZBy6Y8es1_h1oLrd1i_1jg2aWq200mfT_br30MyZkt1ujuDsDW2i2hPiB0tDx7ko2S0W7bf1W6bd1W" +
    "W1X2p7rD0ScWtt1wlxDWErW1s9W5t6d4w6p8iZ1Y6i8W9nCm9vAd9q5Z8xBk6eDeBbHYPhIi2Ayrvt1YxtDk2nCqy10pHad1" +
    "da1sRIsmst1YXuDkFdHsE-5wFwPNs7_71w9m4r1Y7xFo1Gmwft1uacEkGs5W1qCrDqCt3pCuD00r6tD0Awift1WlXEsDd3cB" +
    "c7tD0ZBeACuydt1ybYEkDg6HqCeC0c9gPlVfP8Y_et1aoZEuDvDY6wDX6o5Kilft1uluDaBfA0XBuD_30f6tDn1yK0_2oKq9" +
    "00mC",
  ],
  [4, 1, 1,
    "2CWWpw1mktDmfT00lyt2myt200Wcr3_br30",
  ],
  [5, 1, 1,
    "i1qKWce-1Wo_Amht20hO-c1_60-4q4_5sKk8WCvBg1x8rFvJc5rDt9xOu7-Su5j_1o_1dv1qW1dSB0dAb60g2YDxUqMZt1kW" +
    "2fIWc1tEfRe2nJvLYDsC0v3WDwAYDrY1cj1fX1YW2tKsl2hEZ2z8i8u90fNyU2qItn1oSXGcs1gMiy1WFgBgBz9yPkIo3z3v" +
    "4ml1aCsTxAe2uDW4k7h6w9iSyEEY9mTe4tDZ1qPh6f6l9s6d9ka1j5c10jKtN0iKwKhAc1-KqJW3dIa2-BiAEn1ay2aDuj1w" +
    "E-a1cFmFwBr4eFoRXa10iDq6uDd40Y7u7d7LuAcB-4f1cRyI-VvAz1y2WKyUaIMq7Sp5gDeAgQhW1oHq6p7a6kQy5o4yCkEd" +
    "2s7e3n7j9yBqAeBgc1e5rEW-2oh3Yi3yY1g7Am5YBm1n6_2dAwGs3y4gHX8i8t7d46g6q6v1t5gCsBX9WAkA8cDZFyZ1m3u5" +
    "m4r9-Hye1x5a28iVnEcMs6sCb4YDqZ1wR4gCWDh3kPeGW1uSu500zAWb1kNkPnOrAcGc6qDr6_1c7q3p7p1h9aRnNY6eGq1a" +
    "8y6z4Y9wCZ5sFgGdM-4d1i9mHv3yGw7a6nKmJqAtEqPsAh1uFYOn7u9q2a4n5wCY6t9i2c8nFm5u3i6x6o4cTzDb9r2j2tAs" +
    "7c1_5j4j3m2Vr1c4Vo5rGaX1c2_5a8v7x2h1mEjDY8q8s5fIi5p2c3j1y8r2v6ZB-8q9h7l2y4m2-9w8l72_9cFn2uDjCqg1" +
    "Sb4g5y5o3-7n3r5h5YDX4yJkAnHqFrX1m2-Em4h7g8wCfAoNi2W6eU0hQuCE4x7yF-D-QmCg5d6f9X4nQdBs5_5vDr1r9xDy" +
    "6_2hAn2-4X8wp1d4oBWAcEk2v5d6e52qGgKe4a3jBX3Z6CY7W3m5m1oAd2sBuCCb6qf1v3ySuJf5kUXDZ3cGuAX9a3aEFbGw" +
    "8YAm5i5b9b6qJoEOx8gE-3eBZBpCh4o5w8cb1v3kUwGm5hEo9iW10ObDHyIaGrAm3i5zDo8aMd4lEWIoBb8a7y6d4t7uTx7j" +
    "7y7o7Dm7iIa9e2-8vJg5j1Y1aAo2z7g6a2j3x5oMj6p7W8qRsVd9sQY9pDgCj2c8u2lBoCc9j1AqCg7pAu4m6sEr5X4cEqD_" +
    "Fs7m6w8l4t2kH-7u6p5o7e6n6sLYKZGoIfIx3mIoFqDz6uBs3_5y4W9d1w3x5uAsBp6vDk6z4mGwJv4_AmHx7i2eEzCo3W9i" +
    "8iC_IkAw8f3tCuM_BzFlEYC1u2pAp1sDWAc2h2gAw7y50jEm4f4s5u7BzDxDj9m1l9YJmG0upn1_br30EihmX2mdtCq6xSWP" +
    "n5DsKv8x2fAm8h2dA8grnX2exrCo8h4w4YFl9s7IefmX2ittCi6u7y6xGYDl1wBk3X5w5c7m6nT0XAg7AyylX2ozuCwPZ7oO" +
    "wM_ObHz8W6G-wqX2qovCk8k5YY1cx2XRvX1q1bOhAv6d5hEq6X4CeomX2-fuCYl1Y9yHyGi3uDhKtCd9xHIifqX2W-xCy6b4" +
    "b4fCqCa5MW7zAe2kHZ2q5sMdGp18-psX2WzyCY7g2a9ai1_9zC8kgqX2Wb_CmW1q2hCmAtIr4SsWwX2oeXDyZ1WA-5n5fGh6" +
    "t7l6t6n1c2-5n4v8o1X2cRkBya1d1YX1-M0y1pi2p8CknvX2uuvCWBc2mQmSd2o7nEOd8t8KkauX2aewCWKbPxFdDYQgHn6k" +
    "Ah8z2o5-9m9xAq3e4xNyLGcbnX2ea-Ca7h5u1eFkJq2W9cIZC6r2p8jGw2k2-dnX2wkxCs7v2f6vCyUcBp3Y6yGcD-Af2YNk" +
    "Lt2a6uJgLs4zDyCo9cVob1vl1pHvBqAeBh3t4yD_f1YW1h1_E-Be1n3j8fAu6n1XBqApAf7r5YKdBt8KY6_6lOm1s5b7Z6v6" +
    "l7YAv7z2eFtCx7h4EZB_Hz74rDnDv3EepXX2--hC-6zBY4u3n2r6iBaRh6Z4z2oAg1knnX2uWuC-a1cGy5h2p7X4o75qVg9W" +
    "Oik1x5m4w5mQZ9tM0oKpG_O4-9rEbMZ6a2k3Z7u5y3NtEz2c4vVhSbPz9Iw_oX2ipsCy6EsAgUqd1kf1p5cAY5kBZVjq1ZHN" +
    "Y7r6EawcX2-lsCm9zDsIq2Y9W6r8h3y3w4l9k6k3maeX2gpsCa3hCeL_2-9x9o4v8x5r2yDlDu3o4e3pAh1YDuCDQzDeAh3o" +
    "1s6u9nAc1mLi5j6a5s4x8a4b4d2jBuNg8nFm7u2j9Y4e6UWEg3lBi3kB2ZDWMmJ_QmA3XFeImEKXFoAn7Z7b9WEz1ZDb6-9y" +
    "5gBj7u8rG7g4zDzC-Dh7r9De8dE_7p3yJd6h9o4dLZ7qAX7h2g3zBa6Ov4l6_2y7AqaXX2uzgCUr9s6DyB-Ar1cE8efp-1yh" +
    "hBkRn80eHjR0",
  ],
  [6, 1, 1,
    "W2oW2WizX2eaZDkCwAuf1c4lDu7dX1Z4qEs6pAe7eJeAbIe4yD0j4y7cN_7m8cAWBxBaHg2j5pBYe1o8fSoHb2cCe5x5oIw8" +
    "x5gCyO6o4WD-8-1l3b6yHd36fEoEi6nBjBt6nPhBz6i5v1fFt9k4_6kPYKaMi5Z2q8oKyKJY8lDl1qFWPx7wOyBu6Z1zIc5o" +
    "ImHh2e6p8uC0b3x4oTiKrEvPwQuBa8j4XBr3e6h6xAc4rDvFX4m3w4f7vAl9aNo4XAnCZOOu5bClCd2r3_Lq-1wBfAw8qCd1" +
    "b4wGg7u9w5W5m4t6fFhDu58b5_2y4bATw8YKs6e1-CWAW39i8vAc5aHZ3-9YEh9h2e6c9wCNf7qOvCZEp7c3YDcHf3e6vD_B" +
    "_5c5d7n5g5k5j5gOc9fLeLaKZ9j2XCcFZ8r5W7u8tAgHW4W5fPiHaAi90j8i9y4hCcD-IFn3q7qD2mHcKd2pFiW1IZHv5gEd" +
    "Bt6pD-5w47e4iDg9o8W8f5k4uDn6d70h4f5vBj6u6bBVx2g5Np9SxFXPl7AJdNk9d7s5u8W4_Kr2-5r9t2s5_Bc7g80XFaKZ" +
    "7g5mb1hAgJsB_Gs7iY1s1nJiEWD_JlPf6bo1eGfCc1dA5oAw7e4n5a9e6h6X6qOgFj8h5z4gDng1tBbIcCoInBae1qJoY1r3" +
    "bO-5Ct9d9kCZJb8u5z3XBuEr5-7bQy5y9gQiBkAo1oCfBaLg3Sm9bEe6f9qQu4u2XAg6aFGj4w8uBiQ_Bk6i6aCfDyAYG_4e" +
    "1pEYBoAr2fUeNWEGwAe1l9lEtFoDm4l2tAjMs3-2dKnChHeExFqEc4x6p3yEjQsX1hCuOk3q8a7n9eK-AnI-VcCzEdLwJv1g" +
    "GrDuBuBWBXDZ1oHg5_QaDpCh2zBrKxGrX1hAr1w5vCjEr4e5f2rDc6t8u7W5n6v4YPv2gHvAGY66x6cKr6g4-Lf1XFuf1a6j" +
    "1cMW8W3k3WJZ4rSY9zAgN-2YKiCe4YGq4tI-b2Y3w6k9uc1iCWJd8e3aFl7a3-B-JYLp5j3sDdGo2u72X2yBs7f21m6vW1ie" +
    "1zVs8aY1t2d3YL_Ij2-6i5ZDw8-Kl2oEoJsFX2WE-Ac3v5dAbCxCRh6tGmB2t7b5i8n5z5x4gABj5j8Y7x1MfEYMWEjBfHkC" +
    "XEz6dDgHdBi3eMuUi9bGd9w5lHj5rMZB_9eY2fZ1o2aPi8X7dFWY1u2cMa2Z6mCk2b8p7-9dFaDs3Z8nFg7zHz3x9uC_8ar1" +
    "b1wDiHkFw1_Cr2t8XHe8pEoHe7ZQxHj5fKoAzCeOz7hi1e7fUd5b2b6fJy5h9h9v8iBtBZ6q7d5w5_Uz5x9y4jSrKbSy9nDt" +
    "Ai9RgCjb1te1oKzh1lNXy1y8b6fBW4Enk1iZ1xu1EWAo7j5c9W7u6dSjBxEYCfIYIZHo1WHwJf2vKvHXIo7nIlHm3pJcY1t2" +
    "iL_d1Sx7c1gAo1f9o8o1f5_1dAn3d9h3W6pIsAd8oIe3w1x7-I9sBXZ1o9sCr5g9q5WFi7xY1iCmG-6hHm9y5eBnCr1tEdIb" +
    "Cy5h6t4zGv8uMY6mBpHW2XOeJz4-1l5hLfJ5mBv6d1lI-RdCW8dX1lArG4dPqb1uW1j1c8s7SoCzE-2WEe8z5wEW9kAXFqX1" +
    "v5g1jDd7n4e8g2z1l8e7WEgTf2qAaMcLr4X8-7mX1b9Y7ZEW4iC-Po2cRYQmJ_1cLwFsQ-h1kMWGu8gTnc1eY2jCjBrI-Eb8" +
    "p2Y2e6bEq8oMWKi7Z4u6jTqIw1MwAq3ZFa2s8nGar1Z6_1y6z6n5k1HxCbCyDXUjGu6i9n4m6nAn5f1jCTc9d5l4X6-DtFk7" +
    "jE_Ef1mGoLwAZ8Yo1a6FuFpe1mBf4Y8a6yA-Ud4-3l2d9Z8wIW3qJh8t2pW1yKvb2zAz3w9OZ5_I0WEq6ZJsd1b1ah1u7m9i" +
    "7x1a1-By5z1_8m7WEwBt2y8uItMw6aK-DqCt5y2n9wD-DfFaDu4t5u7w4j3eIaEs5rCx9h2_3vCgQb1bFh7XJs4b3jCYLLzL" +
    "l1f5d5g5t3fJf5y62W5n3v9k3l8t5aCw1W7Z5p4t7c2a6ZJ-2b8z5aGc1o8f4f7d3PbC4gDq3a2h5q3bJp2Z8lQex1yDYW1u" +
    "Hif1g4e9f6yOc2kKfNw1pJgFm1aCsr2fMY7lQ_E_3g55f5z1g5hNb3QZ9nBSe8yBfCYKjJbEnN4tAcNkK6c9aEeAa6y6Z7mA" +
    "a9oCun1tKgQiGkMzH-l1hDmX1rNl2h7_8s6y9mSg5e4kAf3rA0tFqCtFuIzDoBkNZChTIpb1cJsAm2wCMzDf8x8eIz5eFY9n" +
    "EbCxS-1j1fLWCz6d61n3zVqY1mJaQn8qIg9eORi3W7q7x7oCg8tCYs1q4mSnLe6YLt4u5qDt3_Dus1uUWIUuD0dGv3u9ZIsR" +
    "kCx5p4sz1t5kOmJoe1k4aQuHWX1-8hG-ClLp2XCnHa7qIZC-9yDAb5Y4YCaEm3Z9-LBt4z9i3l5W5-8u2nFWEs8jCp9-9XCY" +
    "p2-Cn7aDdJv1k9w9qOrEgGc5mLp8jIrHY4rAjLa8c6ZNmv2e-10kC-500ZAuOk8X8s1Y4WDb8-Ho8_Cm3c4c6tPw4Y2v6v9k" +
    "Ah7cb1kB0g7s90b8r7y5n9eW1mGYMr4tFeAm3y3qGr8BfBsNa9n1iSke1kOaVQtIkGqGAY4gDX6k9Y4eJvQuDr6ZCGsAtLsA" +
    "c8w3nGYFga1tFn8q6yBa4s7ZCf2gBY3r5qEy2o4-9n1tFaAc6r8rN-Em5X6vDe6n8qBYCjBlEg9bJv2qGwLzEaJc5f6g7e8d" +
    "6s9c5u2bElFrAvX1y2v3v6w6k1a7bGn5tAlGv5o6l4fDp6q2Z8cLY8-8z5sc1uSsMb2uU-9y4yEZHm7XB_6w1e8lMj7_EkNW" +
    "c1yZ1Yo1oKrW1wFk8a7W8Z7d5d5oX1p5at1yEcPr3q1gIm5_BfBzGa5ZBj7l3W2pBkOm4tEj7mJd5f2xDgF0l5n5-Y1e4gCy" +
    "9u9l6g2y7gY1Y9e6wr1_Tke3w3wMWCm4o4qLMZAq4c2d5XJrDb9oFr1_C4z5l9wAZOw4i2s1nGi5i4n4x5g8vDy1a9mQWJgK" +
    "f3t1uBeCp9Z8n7dRl2zIrAb4bFw1hEg7m2r7z3GrDsBnKcIj1cZ1xLeCm1gEfEeb1YBx2WAcFp1q9qQz5s7-Ng5WEaQwOW2d" +
    "1cK-E-9cY1c3l4-9iNXEl2tHiLbGZ3j9wItGo2q6s64_2r6k3w6k2a9wViCy1q7v50uDqCl5n1wOWJn7YGu6uDn9wX1W8iX1" +
    "j6k7g9iDoIXDsF-HByo1mCrCW1jPgAtCrArCm8tCxAz2W4vQgm1ha2p4W9wBh8-By8b9lEs4n5oFmAZCtFq2dDk6y1m5l9v7" +
    "b3qCg2YAt8z8Z4i8y2w6mADs3y9m2d6q6iBk7ZEo9_9kRo4dJf8l1c7Y2t1u6j6n8m6q9n9-Px2d2n6-2g6l2W3a2i33-3nC" +
    "Z3uBz1e4j3i8s7sAXGX6fDo4kCt3-Em7iBf3X1oS-6Xb1YHpFiOq3i9b3_2tA-VeEz9mDwFeO_HY9oBb1n5m9hBr2X8kc1c8" +
    "dCcJwClIfEiTZb1qD-7pc1aj2yTtCiHtn1c9Z1p80m3f7aIXB0z7b8-9f9o8kEpKy5i1i1a5yVu5nAcGW6mOnAgFuJsIX7WA" +
    "-7f1_6u2-4e8wH-5v9qW1e9n1X9y1Oc6oK-9rA-GgHc3a5WFzX1qAzAX60uAhAZ1YGa2Pu8nDUuOk6rFu8eG_42w8bDg3uCf" +
    "24gBpBY3W9i7z8u3uCd2k2W6b8sJg1dNz3wj1sEZ4_4x9uCq1_1cCgAVv5Y8b8d2s7u2p8q5ZIY1m3w4hHwCx6mTf9o8k9q8" +
    "0p8Y80z7n8WKx8ePsNxZ1wa1ki1Y6f5cEZLq3y6iFpKYGe6oFpj1qCyBq8uDp10_6uDu6h7eVrC0WBqCbA00qCd800zFfGg3" +
    "WD0v1qCYCsCz6y8b5iGtB0-GqCq4pCkC0XHn9uDX3s4fPqHpCn80W6fPYQpCbPf6y6bOWJj7BrC-SfPYAvJYQNe1y9cBa3uB" +
    "Z5qApCz50a4rCy60W1lOh8r2gAEwKhh1k5u1-Mro1Y6a3X3uHa4Z9aAMlFhNiCdVX2aBk5IMnIuIuP-8v4mAa7i1kLaVo10-" +
    "tS_br30Qcsmb2ksrDY9pPiLX8Rk8YEIo1u6qEv70wg2T6OrAl3a5nOzJp9bHCmlmb2kupD6ZAYPr2-3eC-BA-1w7e1gjlb2-" +
    "ZoDw3rJwTcHaJXAGyBwY1aACnFeCd10iEr3m1s3i20aAt7Y5u7J0YVlb1vEt3_8fNw7p5bEdA78wY_a2ebhDa8pFaIkFl3-8" +
    "Aoygb2aorDqBz9-Bc6s9kNfNi68wjjb2onjDyD_Go8q9Z3oCAahfb2YowDwBXJuEhAs5i5_MmOa2ecva2kmdDWJ_8yDWIYB0" +
    "k5zQfApAXAm7fBhRgEg9gBj2XEvGkDu1b7ZCw5Z3-Li8y4q5XDmIsGaNn9YEy1iDiFyOiQm7g1iCZQa3lEf70z7_Gu3Vg6k1" +
    "jHZBX6y2d5Z6z3v2-8dKZ78idya2u_bDyCz5qEs8pEi4c1uura2uccDkNg4gW1x8c8yFYIY1fGmCa2oCuGe6CaJvIZ40_7bH" +
    "0g4-3jFX7d1XBpHn4k7ZDnEj9z3s4Eaokb2q-mDgEjCZ4r9k7z6W7a9f5YCnEWE8Yjdb2g_kDsFX8q7g4jFqCEsigb2axxDY" +
    "CnHsBW8hAr7qDt9m4m8ZCcEIwoXb2swgD-3rBkFwEaD_3q8yChDj6b8W9b7p7fAs5o1gviZ2YtzCu1x7iCa1o3t9qJx7Su6Y" +
    "Lu4f4hLeB_8LlDoKCYb1Y-14oCv8l1PbBX6q4bJz7y6q9vF8tQhDf6Ka9i9dFqA_Hh6z4fAGWnoY2mZxC-1fLw7_3h3e9e8a" +
    "4uA_6WAmM_7kA8wkfZ2qexCUzFa7a2W6qKM-tZY2yzbDw5XNsBz3q7mn1wEeEzABt3qCz7_Ek900l9t9W9MwpmZ2-zWDq3tO" +
    "y73e3zAl1lRkY1mu1aRmOn5WLvDs1Xq1nSa5o1YNygfY2qXrBqC_KgG_o2rLrZ2gX1fKW4pOk8k1b7l2q6XBo1zu1k5X1p5K" +
    "lFbv1aAtTqY2hEsg1hW1Yy1lGyGXSkz1Y7kMjD-9q7c7ZPz8Q-3l8oLvCqp2iCuRXAcW2t4mOXKuC0Z3d6n9y4Y3_8ZJhFW7" +
    "_CaJsKgGx9r3yEyGk4s7uCk1jA_JZAWKfBZAvKgAf8q5wCWOp3_8sBCuFaMiAmQIg6b7j5d6c7dAj9h8mHe8_2YDyCf3LeCy" +
    "AcEZPe3j2eF_7XGd8s9yG-7c5_EwHi5xIqCq80iQav1tAW8m4Y4Y8fAiJaAuDb2i2bD-l1WMYg1d1cDyFoH_2q2uAy7z7Z9f" +
    "HfAn7nMe8a1jCoKf9oUi5g8cFl9Dx7g5b2_7q1i8k7CX5u7-Aq9y6jOmAkk1r8YDkDNu9mMWKoAab1gf1er1yViIX6kLc8-7" +
    "Z7eLW9sCr9g9YCs3oS-CcEbGm1g3y4mDx4wFYGo4b6wNYEw7n4fFWl1b2ur1YHuy1WIs4g8ey1_8v6_6w7sIYCZ1p9y9kTY9" +
    "-5y6kGv8KW9Gk7iX1m55f7u1Ks8uMY5Y7WA_7oLy3yGsGwDaJ_3cHcDg8qEx7i3uReLm1qPwBi7y5l7bPui1s3y6YHm9-Pb9" +
    "hHMhEx9iEfg1eDx3-d2Wf2ad1Y1Z9m7RWIfCi7r6cm2_c1sr3hb1XBdv1mBXBcKpQkFzMov1jOfY1rUu2vFxBe5X8p7dQs4d" +
    "AiKl1p3l6eMlv1nIg4hD-Gr4aEm5mFr9Y2z7pEzDaIW6g8pSGdm1gNYBtBzAcAlAd5q9g7_QWEZ5tKe8t7v900-7t8u24W5i" +
    "6v5e6WHf5c8ZGj5eAY1ZAt2k7d3x3zEx5oIjIl3n4nAaTZ5zK2j3ZCrJW9q3zDxq1uPrMNnDlBa7u2fHxUXZ1v9gd12p7z3y" +
    "5t4b7f4Ok8hLZ4_Ey6nNbCOnFtBv3Z9s2o4b6Iv2q5p7pC-7-2x6tIg8aJ-9u9r2c9a7ZSAlMeTnIX6dK-3k5jDpUbOq7W9_" +
    "KoUY2fOx6j7b9c1g6-CvQAXHuEc2jExF_FWEwH_3iJhDsA_1b6pu1_6nl1lUh5hGYNx8_Om5X7hBg7z3v4fAg5Z3a7q1eEb5" +
    "a4r4jNhBw3e5HgEh3X8rUv9v2j8ZAcSl5h7t6k8vCXCtM-LbX1f5r8oAe7W7rPe2i2vAzHi3t8hZ1bCk9_DzB6dA_4q4nNZA" +
    "k6t5t9tAoEXW1Z6r6Z6TX5ZBe6-5gDy7oJx1-9gMwPa2RY7s7W9_5tAe5g4yDX2nFb2cCf1p9j3uCz9l6a4fCnBsKhBOX7r7" +
    "w6a3lDXEYIjNTf8z4a2b7dBe9X1XPbHdGEiBf9i1y3r4p7X5iBr3tF_9l4s3fh1pOhi1pDhj1ti1-C_1fBCo4h9r8g18m9rY" +
    "1xUZZ1jDZSrSnOXCbX1b3rBxDmCnLx5W8d8h4e5z4X900z6mG_5lD0_2zCz9wHnAnHu7gAl4bp1y2y7uLzAi6ZY1pW1pOa5l" +
    "38yciZ2kaqCa2_5uJY1ZBiICewgb2ckvDo5r3yLgIn1g7l1t9v3e58ergb2cpvDm4r4eQaMv3g58-mgb2WvvDW4n5-QwMX5s" +
    "5AiYgb2ggwDWAn6eMyLfDn5e6mDCwnfb2qzmDo9xY1-NWClBsEe7t1Y1q98YWhb2agvDg4h6eKqGx2W88sahb2cZvDc4f6uJ" +
    "kGt3q68yyib2WtiDe6zFiGYBnEi9IwalZ2aeuCiAh8l2h6h4m4e3n8uUNsIad1lTq9Tl8c1-ahb2ynxDyAX7t7XBW8w4v2vA" +
    "-9k6l9z6a6d6y7u5n7Z6a6d6g6y3_5h4y7vNuGvNdBks1v5Z1y3k4bJcV",
  ],
  [7, 1, 1,
    "W1YSWoob2syqDkGt8on1oAqItRp8v3WDX4y3e7Y7z6z2lAmLUY4wCiCxAj9uBoQvMiDqE3xK-5Z8c5q5-AX7c2-Bd6v3d3c9" +
    "-87a5k9bOyCf2mHd9Y5s6y7-6jDa2oReGp6uBu9UlBWDa8ePb2r9W6m9qCkCx4t2qEbJQ_5wEX3dOZ6qAj7X7a2oLy5W1t3g" +
    "9r8dBp3eClBtF_Fj6u7jAp8zBv4kF_Ga2bEhJt9y2u60Ia9lKsGgDs4u6l78aGqDVoDgHgNY2fEi3u8oAtE4b4cGrTfGqPmS" +
    "oOl2tDWEwKfAk4mHmCq2u5x6sEkAiW1Y2oGbRaDDcHbLh6vGo3_NcAnB-CW1eEuIgA_3uW1wCo7eAXCwAg1a8XPo2xCcEzBz" +
    "1t2h9bEm1o5-MwNZ2aVWf1vw1n4e5oMcKm6p7i3g2W9z8c1yBKu8pCiEr2W2u9XHcFaFb1w4o8o2p5qDe5y2h6t2k6s8n2s1" +
    "o6q3Z8n3a8mAwBsPy5w2-8eLm1g8tAwJe6k5iBl5uDqDh4f7gAy4k4WPhVXp1jVe2pHf6Rm8ZGpDvJiDt7jAhTq8-4u2rBk4" +
    "c6yy1w3YIp7c5nAt1YAtBYAsCiBh9ZBw8z6W3j9Jb4z5x1NxFWLsAnAiAi3cK-JcTuJkDd2w9tTWJZMZ3w1w5Z7Iq6a9bEe9" +
    "WBc5wFbDsHs5cBtAW6W4p6fNiHzBYY1eHZAuBqHsA_4k2g7gPrD0sDk2o2l7gz1eFu1jAuFrBq5i8_DY9i7iCaMY6WU_3e3_" +
    "4jKZAv1jEwp1w7oUfJm4e9q5p4mAwBWCx1YCvEvLp8dVW6_3w9Y4jJn5x6WQnQss1Y9ee1dMYEk1Y9bAm4sBdC-Bk6wBxBo4" +
    "g8sDy5p8tA1aCt7qGYF5i9xAn6hFa9k2jAfBzFdEiOu2YCup1it1kW1c95kDWG00c9W3b9rGl10xBWMf3TXDcRJwW1pHm5ZH" +
    "n4bKWDpCuc1WZ1cGl4kVkFZ5z4i5b4gOwLgh1Y8qBYKq3vX1-Tu7cX1ePkTwW1l5m4m5s4g4j5mUiDrH0gAWBcW2jUyk1qDo" +
    "Pp6wBYHc1oH-Cu7pEl1aFW3o1p5a3y5h3zB-9m9h6s2cEa6hEmLw5YMfEaEiCaUiY1WR0iBtDk1aIj1f7XNWGr1Y9dBcDy9x" +
    "2-5s5_6l6a8iIsNaY1k9zCe6l1uEeGrCu5rHeEh1b5p6sCp2aB-HnJy2t2-TpOaRz5n7hPcCnJd3j6jBuW1tQkG2zCz3Zc1q" +
    "T1W7lRs4g2xLd2mEpBgAZ5j4i4a6hQmz1iFpCSvDeVfMaTn9s2-Fa2rGgZ1g6iDn4uLtGyDxNrDuNaQsVv6gH_60W7w4u3XE" +
    "aATqAwGr5eAe7n8YFOr9q5a1WJX5f4x8k8uSZ3fDYB8-EkLuRt7q6cM9_7oFjBr2kAk4GWDs7zJs4oMX1pKiCu5d7-7e9s2n" +
    "Bs9q6-H0xIeFbArRtOg3_BsOw4r1kIWAkCxAs8c9W1a8sH-IvGs5eCgHh7aAaJg7pY2YEiEsHr3Z3i9kK-IeY1kAw5l8f1mN" +
    "h3mBo7l3s7k9XCu9iFtBhBfRq1hHcTaHj8-L-9iAz7yNm4kAwOc7hEoI-6mCX1fEgFzDwCw1YMWMga1xJkMwPh4iDYGW4X4k" +
    "AgBcEjDgP_Y1e5tBiChR_5n5YIo5nHkGw5pEe8kEh6-Pc3YHZDwd2_BuNxm1v1nGtIhFqAhAr9_Gq5n6y2YEiUoW1dCWKW9i" +
    "j1ih1-W1hCWJ-5gBZde200ztSO2eGf8w6g60_9dGX6s9lAo6sD0dKi80Z8b8-3l4zHsCa6Y7bGk3K-ixd2yopEw7nLaJY5W1" +
    "cQsFu2k4kNsA9a1o1zL0tQjY1IiXvb2euqDi7j9Y5-4o4lBAa9iDg8b3q5k9h43kDe2qu-e2gvhEa2p2Y3n2a5z5a4s1w4zA" +
    "wLF5yCuNcJeNW3Z6p5yE5rEiTv6r6z8aAr1XCZ4-6jApHg7wKXF6l6ZMZ7s2X1WDZEt5d2_EuAy6i5z4jDr9eNa13jCzBW1Z" +
    "3p9_5cBp2v4x2A_4uGOo--e2kbkEk8_7-AW7Y9bGv4p8uAe2e3g6x7-2c9a6f1q8b8k7vMF8qtze2YceEyFX2f3YOxAo2-1w" +
    "gpd2mjiEuQg5e5f9wZ1yDk5j4o5w6zCAx3w9q9kW1qZ1_2fAuDu8gQo8-3wA_7k3wBo8e2jUcGp2j7xPf7jW1eSz8_3jFZGh" +
    "1ZFi9b5vEtJ-4h7-Im50tAuFjEvJe1u2X7Icjze2mdiEoSIY1wd1e8y6h9i6nAnIY3dEl7l1W7l9OWoqb2s-nDwBt2n4hJmE" +
    "l3Ls8i8j6Z6gA-Cw6_Ib4i4mAtBw50c8a1wwqb2sXpDaY1zRYAc9e6jLaAu3C_Di6k2b6qD-9m7X4k9oBZO-B3_8eNo6gAdE" +
    "eEpJq6lC_7tRc5Cyvhd2sohEia1fEc5wLWEoCfRHb8_BCWWsb2gojDa5r1mOs4r5X16e9jMGKWoob2izoDwEb1v2-Gi5Np7W" +
    "9wOy2y1kFx7o7pEfDzDl58Yaqb2ioqDi7lGwEo1Z5oLi1k_hd2uofEwp1p6aFX9iMq5eAj3_7Fm7l6s8m4e6f6yAq9t4-KgB" +
    "i2d7qAfAVX2eGxIZGpAq9lBf1dRzPX6yDpDm5jKlBC-kub2gzqDIhBsC_5_1kFX8p2s6m9",
  ],
  [8, 1, 1,
    "4iBijef2mkYEs2n9u4s5oBf5Wg1hUc9mDcMZEXHj2yDv9f2z8h7Y1iGvs1k9VX6zHeAvJn3t6W7X1-8fRWLhSBvCYAeIq3j5" +
    "p3xJ-5j5bNl7u3dQmLVa5bDa7W2n6j6lBwBy9XGi5-1q9zIkBh1y5tAfKo80zG-7y5n2f6mPv40t7aJfEwKj2pDu9c1iPWQo" +
    "7nNdKeBrC0hEY95z6_2W-2lv1yY1fg1w4bVqMzSYJhW2zItm1uHzSx1dTsHZ9i5mIeBe6cc1hJcCob1eHy6-FWMX6eSm6yFZ" +
    "9sF-6i8Z2YX4qAc6mMyx1uEqj1r6r3t3e6aB0m8uMqFWEwEqk1Ya1YN0wCc6b5f4v6-p1sZ1_Ha9i5y60x6uD_2eD-Fn6gW1" +
    "qBeAsF4wA-CaKad1sIwGaUme2WW1aJvBmBm8WGv6eOWFaDc6kb1kMoMi5Yf1WPc_1n7oJsEca1uEwt2aEsO1wRqIal1-2go1" +
    "a7sDc7x4u8gHjbP0b2_4_Cr1c1jEjH_FyDZ9d80tFZW1_FxAz6Y3sGvMnIw3Z2p6bEo7QZ9bX1j7c9v3_DfQeGGSuGg6nGtC" +
    "r2l6bUiBp4hQZQz7fQk8u2j4ji1WFvFnAtB0s8XESv2jFeMRh5hPkVl6xK0fAj9kCUrB_8s1r7W9a1j6_Ph8XBb7e9Y6q7f5" +
    "1p8rIi8ZDx8y2vBpKl1tLy1c8cGJz9d2v8rJqBr8j600fSdGYEd7x9Y1tDWH0lHdP_Ev48wqkf2YZqDc6d3-FcHfHl2",
  ],
  [0, 2, 0, ""],
  [1, 2, 0, ""],
  [2, 2, 0, ""],
  [3, 2, 0, ""],
  [4, 2, 0, ""],
  [5, 2, 0, ""],
  [6, 2, 0, ""],
  [7, 2, 1,
    "s1gb1Woob2WuqEade20w8uG_8qAWTvKyIsOzBfJqBzBe50y4-DQdDHL-L0kDqIgHs3oAZ6e8-6p1mh1yb1mb1rJu4qDe3t5y" +
    "DWLh7f5nMw9a4JyBuDmFkKe6WJgNg7y3qBnAW3eDgLw2j8mKk5v1W2WAvCQm3g5XHmNnBX2W4z6zIy7X9tAd3W4sFaCj3cBs" +
    "9e4d1oBpTq3dNr9xh1f3fn1kO_TmW1t9So3q90p9i9m7uClE-u1W5ib1tGYp1XAX5wSi2l6gJeJXBuFdDs20c8YHg3w3e7p8" +
    "0eKkI0pHuCzEn8f2nBlX1i700x8n6W6h2vEuBjEWTj7wb1aVOcY1vBy7o1z7bA_7e6-GlJwAhOt3v7-7Y9EAo9-ReX1q5k4e" +
    "7Z6o7uBt3s8mIX9p6Z8mKlJl8j5xDa9VlTaRrMwJeEf1u7kDr4c4yGsk1z2Oi7c6Z4c6s9gLg4k7i6p5iJW2sBw7e1c1eUw3" +
    "hHg1-6o6-2f5Z5r1Z8u4n7x9xQWZ1Z1ek1pRc5XJd9Km4xKf9d3kA_1q7yA-Ne6e7-BqB5_2g6-EWCY7YSv8m1X9rBn7oRi5" +
    "qDiDo4i4fFyNw9wGoOZ6b35a6oGk4YCeP_W1W3b7mFm7w9l7GX5ZDzSt3xDgMp80i8Ku3YBj5sDpHs20d7j2q7gDg2_5Y2W8" +
    "n1m8v5g5f9iIw5u2-DnJsCWGoC_9YQ-6q60jAkFjDh8xQs6v30yHs8lBk6WIh5lIgEq3ZMzBt1hJgi13aMiCiCv1t8m9aCl3" +
    "m1zDm2u4h1e9mReBeW1fFcX1o3m2Y5b9b1y3Y8fDn8dIc9pCwNp95b6q9oBp8-8kDWa1g2yAfCf4h3yScDdEx2pBY90YMhG0" +
    "0wEvCa8n3zMZB00qEfBeAgB00-6zDqClDdC0-GvAEMo8e4b6sW2sHlIcGwRiG_7qOXJf1Z1yClIiAZW1Dwb3YRy7h5f4j9tC" +
    "z3p7m7tCvKwDdFe9w7s2Y3-9e2WFW3tNt5f3n2c3z4-W1w8r3xAiAa4bBnTi4z3XLw6l2rOeCx90YBmLb8-5i5aCh5n4n8sY" +
    "1wFHa9_FZ2i4kCfGq3r5kAX8f70eGkCi2a8sI-4k9X6c4m6t37v3c2Z3-Bc3p8_6W6bBf7d4yMrIeb1y5iLbDiMkGx9aCOqG" +
    "iNh5sEaBs8X2e3-C_c1-HZBcIXW1_QdF0iDiEjCwVvX1m3g5q7f5e6nAv4j9e5rFyMa5q4aJpN-7WQeA-7YBtDcNkFrDqJkB" +
    "_5qLsIs3pBm1gE-FhElA0xBlUeMXDqCCi5eFwBj7j8aZ1aEmj1h1eEi5q6o7xCf4r7z2oBp3zBk2u1y2fHgTd9X6f9qFv4u3" +
    "qAsGb22hFZ9l5c3tCzAd9m9q4ZB_5i8p1f1_9-MqUUd7iFk4t4jBuD0fDtCyCjKbHXFaLmAs7n2Pf9mPuMr1YAxMrIv3o9w3" +
    "-PuCX4a6qF-Ep5X5vBy9xSp8f6qBfBR_6t6c2g3_6kPa1qDq86W6xLd4qEyCW9v6t3mZ1r4n2Sk8dNz1wHmAu5cEbK_4h6iD" +
    "XHy60ac1hCm3k9YBxLo4p2xHZTqEq5m3d9y8wGgHr6l4vHi9b4iVoBdCa2s8m7x2t6-8eAz70i5mY1i4YDl5wHq7X2qIy5a6" +
    "q4_4y8kKmAZ3fLcFx2kUpLw5WQ-6m7-UYX1m3eKeX2pCyBfSTpOgBhY1Y3_Bq9gBj5r5i9rFy7eNgScW1u7t6wHgGa8w4gBc" +
    "Ek2KeCyBy4lHcGZY1dBYY1cJym1s3YPoELp5cCc4iAjEc8aCnB9X2qAaVsEyEp5Rb9qA-7qCh5_1i7kUyHs7sCda1_JZ4q7X" +
    "Ll3X2i6qCc9pLg6k9c9p6i8tAX1q4mAbEl3b5pCrEt5l4hCzDVb6XCf9k2-6q5xe1XE_8u9w5gC_6ae1pJn1p3aA0Z6zO1iF" +
    "qEo9g40Z7oBeAYLp3zKc4-4y3cLj3r1b9eEv6c9q4x5f6wAp6aBBW3g7gHfBx8pCs3X6me1mQxEu6c6uAbBf2c3oDnGW2aGc" +
    "6dJm5o7c4b1YApDs2cBkA-Bp6z7iLnNW5x8yBza1r2j2k7tSdDxCXFx9cJdGu6FmE-Z1mCy1-6pAY4w9y4vDqAuC_7e6c7lL" +
    "gCeJx3h6gAY8DF_7-AwAp8b2c6a8l9w3ve1j7p3-E-6Ju8qEx70wCo3x3XMWAX1-7cFtBc4sJm9x4ZQyOc1W6dIcLbEiJZ2Y" +
    "1-KtDNrIsHYBgCp4eC-E0mGll1uHuFz3o9m7g4d8sGaNiVY6a1z2hAo5b1gRWAxf1dOo2vGca1mHt3zCo7f8tUZ2b9ZGWAfH" +
    "zCp8iBdDsMWEj2x9uLlDl8v4c6XBoMmCpBc5y8q2b1wGqMePl6yMsTs77vAsI-10yw-1_br30o1Ygaf2gacGi9u3L_8iRb2Y" +
    "BiFwJu6Z2w6aAs1d9oAgGeH-Rx20s_1tIbAoDj6fFjIj6c2k5f6b5fCZ7g1g3b6rW1c5pZ1tNo8d5_Df9Y6_5Amk_e2WyoFs" +
    "CZCgBq9l1eD_5q6Gippe2cueF-IhDIYJYBkBz3W5fBn5r6r5Y4z9k2chXf2spnFi8f7l3rCwGk6q2X8nEx5cTl7YLhFa6-9Z" +
    "Fo2k2kEuf1iJkJ_7Y1uGnGt2lFo9s3wSgKg6e8X9eHeI_S-2Z8_5o7s6hA-6e9-BhGeAdHv4l7gEaBcIX7g2fDv5r4_Gl7o9" +
    "ZX1bRwJXTX3tJuIdAbRc3dCl8Ei_re2offFkKrFoBqJf5qHuCyBfUbEe6dKEut-e2ykzFiLrGad1c2kAi7tDoKe4m3tS-C8W" +
    "xbf2udfGePnE_5o7o8aBa1yZce2iwyEoSjHkIiNaQc8-Kb6Y3v9f6p1k74eN-Kx2aOj7i1n3qGpQqChKfg1_b1uHl8nBx5c3" +
    "gCrUAuYXf2qxqFwW1t3Y3iHXOz9b3e6Cowyd2mwzEwLnIuSs1v5YAbEp3nDkBKehce2Ws_EmJrCsC-3p2n5oCl1iAgFdZ1oA" +
    "z9l1q7Z4b8r8Ugtye2qxiFq6n6X3xAmd1nCkAjEgGo2v6sCaLy8OW5zQb4bKg9f3WHpAJd3oAz8jGA-zWf2wteGi4hEaX1Qi" +
    "SiKjx1c3EmYdf2Ww_Fm5z7GWEmFo40e5X3W5nHjA8m_Yf2q-dGy8_AoRWChDy5Cg__e2ox-FeOfEqCaFzD0tBgBlAz18quXf" +
    "2WmlFY5p8mIq6v6e9Aqzae2WYzEo5vCuPwCCYBpDW6CY_bf2wq-FsKd1gGwFXHx1l2r7tCuD8oxme2mkWImR00WDlR08sqxc" +
    "2gnwHmRZ4kKyEzl108uzvc2aquH-900WOz90Iuzvc2wsvHaa1eDY4WOrCyAZ6xAa600fApFrDxB0Cyquc2aivHkDvFiLwFlE" +
    "-Nx600dG8Whzc2yoaIuBvNiG00wN8sqxc2YpiHgP0vFaOv60",
  ],
  [8, 2, 1,
    "i2yW1Wudf2kqdGi6JWg1cRc6Hv7tCo6b5uAcBi9Z1o9i9tGh4b2-4iFm8lAp1n6gJaY1mMXGNm7u7ZKb4X3Y6m7i2_7X2x4y" +
    "9yOqOpPt3v7mHqAc5vOhA_Cq7jEkc1kRt5Gp7g2iAhGu9gRp2f3l7oCh2aDkBl6eCq5iAi8z7w6e8e4b5YAs4qe1nAaAqW1j" +
    "a1Z6w4m5j7Pp2k8pBh1qX2y9UkOfF1u3i9m8X3X6k6e4-8YBz4Y1ZAqAo2n8m6r1uNz9Ph3eAsn2rEa6w6vDr1e9kBZB3i1Y" +
    "6yRGxNaBWW1Z2s5u9nL7XGaKDyObDkAXUjJvO-RpTX1bHtVh7YBqBsLXAsDmFo9gBxNcHs7Z7gPyJrUe8y5rCyHm5y4yCjAh" +
    "2p6yMaCrNjLy6tP-4iCq9m4q8x6cGaAwJnDn8ZEwIXG3dBaBY4r6yD-DaJgAX3k4zDX7Z1YBXGmDWFaEu2X6aCmEm6j4-4a8" +
    "e6nDY5k1iGuCNa4iAyAW2zE-2YFaHdEx5k1a7XM-4gH3Z2yC-HgDjESk1u8-7b2f7g6sBs1mLnEoB-6i3nGsGNq3oIj8Gk6s" +
    "3n5yFYVYVt9Qr5gAwJh7xJWDhKx8w6WCiJm2l72fEuSnW1uH0a8uQr9cDo5l7s7WNsJ-AiW1vKiLY1cCg80qGZLgTW9g4sOm" +
    "FoMy4_2er1kn1k6YTrBgCjOWFdd1u70m5sa1q63d8wIgAuPAsb1dBuY1uIs3mj1f7a4mj1yd1h6-5gHhASmJYPgh1jAo7HcC" +
    "lUw3a8y5o3r6WM8oGmO3eCgNq9h6WN-F4c8tVwc1sBrc1_JuIrOZOrUiPWJe7jSzC0zJnFQlKdFv1k5DfJpHjIVoFxz1wh1c" +
    "CrAg3Y7W6mGZ8m9k7lIm2q1y4oa1t6t9e8yAm5r2WBh70i7sY1gNvEm6k5oEf7WLgUzD2i6i7hB-7o1Y7gDv2q2X8o7k4l1m" +
    "DoIi8h6k4i9i4b9w10cOaD00xGY4oIm8b21WG-VOue1xHj4hJyCW2t3XGYPoAx61W1q8uDw3W3o5_6Y1aD-Id4i3yEkAfDl2" +
    "Y6a6f69pCf7n8wDyEi1g9-8r8x1s3aCkBs1p7s7p6XAx5m3y50Vk8pQs8e8mUdJkAsGj2gGwHd8m2RsDnBn4i3wIh9OhSaq1" +
    "jx1cOWOi70h7uDy6s1x6kZ1GwHcBcEf3s2uAyAZ7uBq4mDYq1jCk8qDq4bDqAYCWHdSn3q8mGbr2cY1WLu8s9nDot1rLyUaA" +
    "m3sBaGk5jIa1u5y9hTwAoAq8_2eFsKTvJa49Y9rDr4u5kBfAg4t7b7X6d2lBs1zFJbIk6d6nIo9p3XKvAgAeZ1mLVwJd4c1t" +
    "1-B6q4w8_4YJoBwBhq1k8tx1nFi1W6xEe6xDr2qB-3wDj3f5o9o9w5qZ1Nfx1-Ds3-7oE_8uJmAe4ZDeb1l9WRe3x9oEhe1m" +
    "Fi3YMkGi1YW1fX1JmDdG-BWIn8l2k7pc1ce1nAn4q8-5WY1jNm2yC-GXk1qi1zW1YVw9iMme2x3-d1g7iAXEy4s1qAu5Z5iK" +
    "-CXDbCk8n6p9lFi6Z6t5zPe9yZ1YMZ7pC4i3j5dEl8t9no2iIv7qb1o6wb1-Ho8mJ-6f8a7w4r8yIy638q8kHr1t9u4i8q6z" +
    "9u2l6v6_RY7e4kDp6-3eKeFnLwDo9s6h5e9k8o9wEaCW5X4z5a8Y7oEa8v1_HoIQ-JvDW6w3eAw9q1n3WCmRsJhCY5_4gFXA" +
    "j1g2y8jK-6pR_Hb8c5fi1jBlW1db1Yl1u1gFv6d8v2nDpZ1fKb5X7k5p2kFcDs7FaCd8zBq8eEhId5dIs7bKr6Y1n8vBq1pH" +
    "pDrm1_DrEbDo4rBlKfFl2l5pFr4Oh6t1u5q1c3Bm4uFc96mEuBmBtIYJ_HtFh4rRdEv5k1oGjCiHcKyEX5m7q8-JmRs6i8r6" +
    "h4hHy66eSoSoDr8sTm40i7y1p7wQgCY9X3a9cHWMcAb7X2cUsc1qx1wUy3yHwEq4qCWOqy3iu1GcFlAs5hOrCtW1W2h7lAg4" +
    "WAv60y1t8X4w7ri1DvDeKZW2-En8aDlm1u7_MeCZA0l1j1c1k1lmW100xw-1wLg2WPwAm5tBl5h6nHrAr4xBnOZ90l5q4f2p" +
    "4l2Egzmf2WYZGw4-4o4nEyGy5d7e8jBl4Ly78gcef2YpbGoKX2o6aHpMv4Aozjf2whkGcNfHiNi5rNWPb9SEo_ff2c_cGaAZ" +
    "Aq8y4A-7cADu1mGr9-1s7urkf2WuqEkbP0i2q4rJqb1g8sMeKkM_Hi4-4y5uDv7w1YX1-m1ae1q9sSs1_6Y6k6gHmk2WEuJs" +
    "OqAxDgCCq9wMuBbCuj1-A0fF-FvAmu1f7XAfA0s7mCW90f7uJg5Wr1oc1uw1eNaKWn1kLCy6bIW7bIv3z8W8LWJjBuDq6oR_" +
    "_1v4jCYCe3W5lLc4ZJrFe6oF_Ry5e1W7bEi7q4uAlJm1z6YGzAy3Z4kItGWCj7b2a4u3xAY5bg1v4lNzMZDz2X8xJvKfKcNf" +
    "9k9nFj90x9kCjK5xArOXA-5hk1_AZSy1bt2XY1Xe1bOX6x9e7f3pJx9m3hBzQnR_Khf1mRlAdd1Y1x9tz1dNpEtLpY1vVZ5x" +
    "JnX1lFNxY1bg2y3Z4x3Y4_h1hl1x8pQpGXIu4z7tFv2s4bAlDa1ZFz7k8p2gEv1j8z2b2XFx1cBn8zSh7k4v4tAk1gCp82Z7" +
    "tFgNj50dJnAo9lDbKlJDfW1xd1kKq3w5gFgCa6WDqEjHtc1dHjRlHZ3AYphg2qwfIw7fDsDt2oZ1kJpu10MyYpg2sucIsb1d" +
    "X1cHt8c9-3rBoBo4Y8zAm2w1-6gEJZ3q5fZ1gBCW-mg2W-fIw6d6iTg2ia2fW1sPY1qAcZ1Q-igg2e-uHq5bAkGAkHvDmCb1" +
    "Y4WBeEe4ZCo4R-DjMl2ZJy7x1d61k6Agfjg2soeIoDbNeV-5q2iAjKiNCucog2wp-Hs1x5cAy3eHeEfGj16x6Cmeqg2cmdIg" +
    "EbEiNc7t3a5w6y3ZTg4MWWlg2yjvHwD7o3cAg8v5gCoBhHh2c5YHdBw3_3rCg7r4tGZ5Scdig2s-uHoRjLh7nEeHw2i1ZDgK" +
    "0t5W8yGmCnDi4YFc7d7iKu6i5hNgMji1_N8uzrg2qrfIoHd7RqFhE08kglg2mXfIW5nDoBgGx7u48chjg2mZbIcj1c9gKwV_" +
    "X1d8Eoqgg2uztHaQzEk5wDh7s5-7i1fDy8ZIn1Uoarg2gneImSvJY3ZVwMj9zBgNwOqDt6-4u5g6fIc6gGc1l7k9W4m5t9y4" +
    "xAb8lQuCCwuog2icaIej1fHe1o7nSu5h6gAXB4W1yrlg2amaI-b11w1fCeAh1o2fFu5W2p2n7-9m5W3jAWDmCVfFWKiOlJoN" +
    "vSYGb3uMpUd7Gs_og2kjbIkPpKsW1RrAiAp3_4fPo8s7aBb8u5A-nhg2uXoHwOiFl6u8bAj3-3b8KYbyf2mhuGuDv8Z4sAuH" +
    "v6t4a6iF_9hW1mOy9t8dB-2m2h7Civfg2sjmHcSl7-9uCpH_6v8kAx2vAIk_xf2-YYHi5t7qGu5mDn9mY1sCZE-5d2eAzTr6" +
    "Kq6Iq-yf2wh_Gms1v2w2wEr5a4a9n4c6k8_7q3u6m5xk1hAAoczf2ihWHkPw3Y1iFcAq4xKZ4Aguhg2sknHw5Z3r5l6w8v3k" +
    "BqHEgpxf2yy_Gi3f7o8mAwGf5uLuIhNf7zGYAIcdig2uriHoBDv4h5i8r1XD_5-9x2kGsElBe1Re98ap-f2gkfHm9x8iBk6r" +
    "9kD8iduf2qhYHoy1li1eJmNbc1-M8ad-f2ghdHu4dCg6c2a5yGAgbig2ydhHga1aHf5q66d6dIv1Aso-f2unYHs9l9s3k8sR" +
    "g9zQc38mykf2uyrEWM4qB-GfQJ",
  ],
  [0, 3, 0, ""],
  [1, 3, 0, ""],
  [2, 3, 0, ""],
  [3, 3, 0, ""],
  [4, 3, 0, ""],
  [5, 3, 0, ""],
  [6, 3, 0, ""],
  [7, 3, 1,
    "6m8Woob2W-fIWcr300Yls2fv2-Ljo1s1WA-Exj1iMfT0_Kp9Y6sDZ1kX2jBW9iBZ9l2xQd9m3vI_BvGy6i4k6ZGg6k2aBXBw" +
    "1YFoEdNtLno1aZ1wBm4m2mAuAh1r6wBYI_1mByEfY1n4b7m2-6i3zEAi4c5nY1h3jHsBcl1W4wLbCyAu6_QkAti2t8dd1mLt" +
    "Pj5_9gP_Ac3wEc7XIe6a95e2uGbE-2sBuHnHYNuIxLs8qj2YRuIqF1Y3ZPk7u2e3d7pEkX1q6-6-NX2cIk7p4lAu7Qg4iAaC" +
    "Z2w1x8b2wCpAs4-8-2y6j8p5wEq8c4hHUk1eGq6i1x3oEq7c1y4wo1kPcG_7-8fBv1qBm2w7a1b6o5q6a5e2vGy6mBgDo2t6" +
    "k4kNo7u1jAi4k81d9W9d3u3-b1y9PV_Dw8WEj2cUgU-UgMYs1h5q6WEIz3oEWBv3yOeHaPq2d1vKWMj6e6m3_4cAW6Bl7oBm" +
    "JwJgAh3f1rEcGY7i7xCYGwEoFSp6YTX18uOcI-1s8zCTXBe9g4YDuBc5-B_2u6ZFkM_70ug5_br308iZnd2YxaLkR00g9jR0" +
    "AuW_e2uXrJy9h8yP0z2eNvW1p3",
  ],
  [8, 3, 1,
    "w1WKWudf2W-fImmW10g8YApIsY1XDl8pa2kb3xm1uk1vi2Wg1tVY5ju1b5vVZd1lVzIrBgHZn1bX1k5vJ_-1fR_AwCqFt3m3" +
    "aFzFa5lh2q6_KhD0aCgDe3bY1-k1xEia1bJs8nh2k4je1n6_Pfx1zFx5W4pHXi1sB0wBbn1x6xCy6-F0iO-DuDv8y6w3cPtK" +
    "yMmKcNqo1v1wBWz1q6oh2w1-k1tBeGdCk3dJy8q70f8t80g6_EiMjAud2Yn1y6y7r3yEmTsGtEcAh2-FuFaScp1qY1kX2sFY" +
    "9gOyb2wW1kl1e6wJ-OYVYGx4u1if1iDb3aCu5nAkLwFW4d6ul2uKsk4u1ar1iROwHfPut1lf1W-1z7Au70o2Y7b7z3oAkBde" +
    "2wr1pGwX1Xm1sd1tm1mNda1uAt7f8tDY1qDsApp2ox1nCw5nDbA0sFtKe6o5m6dC00eIpVwVk6o4ri1oY1fHa1y3m5lFq9Z7" +
    "r3y5m4hCO-3i5xFcB_Cd3bf1aNho2TlRy9rCyHia1rBZ3sBtDsBo3qBvE0kBsBvGsBhV-z1bf1sCtDv8rDW9Xm1f3nh2aNl9" +
    "j1oFfNpG0eEpBr3v5j4w5f9v5rDw50d6xFe6hPn50X6rDw5tDlBtDE0l9rDY9ev2my1yFi30sBkIm4cf1y2Y9h7X9nIuD00b" +
    "6qKs7oKtBaAY51bBgb10W2eNb800a9mRnFyAk6oGW2rD_10h6sq1_7f3x8uX2zb2gApk1yBhCkRq5y6tAsu1x5yq1ma1ma2y" +
    "QmPz7yMZIkPh1qx1bW1yOh4sl1rSmj2dGca1nFwc1Dio1aAg7e8j1qEbJLt6oW1Xh1wl2jJk9o7m3d4yCtt1cf1h5n4kEiE_" +
    "AWBtPWDkAX9rO0u7gChBjGh6oAcAe8rQm7r5_DfGQJgHfCi4v4rAxViAY3-E_L1n4bC-2aCjOu2iUg2cFc9jFw5tM_9nPuER" +
    "wExTc2oCSX7i5-FSk3-98ZAg6s2c7lAw3kBSZCyKmLnIsR7mJXCc2p1ib1vCCbLaKs8kC_PYCi3a5Z4X5rPw9fEn8zBa5q8s" +
    "8n6w2xHq5p9XAtCs4W6eHtX3ea1ZQsEo7u7vX1eAs9gEFgH_4l4n5k7c5i2vNiGyFoBiCoZ3XY1o4g9a4r3wEtAo11-Jv6i1" +
    "k8c9r5yKo5e5zJug1x5VXPYa2i62p7WIo7y2Z6k1cNe7zNx6v3c6pFb2hDYTaScDXOxAzTod1_Kcb2_IiLAwLzZ1ct1r8By2" +
    "yDhBq5hZ1et2XUiNvDQiC0yZ1WHdW1x8pw1om3nf1oz1o1uDn9cAY5W7zPyz1Y3e9lEh1uDg2b9g7s6n3PwDtj3ci1nt1sX1" +
    "d6o1Y2Wudf2evvLg8z2qGsb1j9-FqDkSd6a5e6X5WDgJwSuGqEX1d2e7wBz7wBeHYLi7-2f6tBf3vGfOoKP3YFaY1wUySk2c" +
    "7mH9o1bM0Y3l6rDc5ZBXEc8iFXO0l4r2xAW2c1Mrs30s1kk-f2uyiJkY1jd1Yk1_GmX1XZ1--4dg2yZ2ZEsk1XJgTlLcZ2aC" +
    "uKgDUWc1di1wW1pb4mUc7iCla1cLZ8Y4f4x6eGf9l4z4l-1-a1wn1zLm3g7hEeBXZ3yu1nb1c9hm1iOjo1nG8aYlg2gojIg9" +
    "zDWLYH_Dw6Emphg2W-fIqu10a1Kl8cZ1j7VZAcInOl18ytxg2knwIqD_5WAc7pFs6o1emjg2WdjIcW1Ze11lDv7Z3mAr1x8Z" +
    "9sSjb1cC0yFw6qKTk6x5yi40-3aDl8b1ZPuTdJh4X2gCxFoBm3Y6tRz4i8a8fW1PvUYTjj1v5ln1sMCeWjg2qwhIoEhAZ3Z7" +
    "c9NqAqOxCg5Uwcbg2YYdJad1nW1Wu2rf1iMfFa8fGaEx1p1mX1dd1WOW2m5lv1q5x6kNhD00XKhHYKo2gEOmsgg2ezaJo8lX" +
    "1oLhIca3b4er1rFjJaGY2k5zl1g7s3YAv3_9Zl1s6g4cGW1oulg2axlIwLvCkBo1oIlIsr1hDm9qRt9e9wFs7bDo4h2kEXIj" +
    "4h9yBvFpIbKm1lGXGdD-8Umbqg2cdpIa8p9t5vMqRr5eGuCw8v9WKw4YPv7zCk9c8uA_X1a6p3-5-7y3X6y3vCbC8kspg2-p" +
    "kIwc1eCfAY8nMREknng2qcjIcFlGiBwJaDY2y5kAnVq4_Bn68iwjg2m-lI-2lAgIiW1rEh7EYWsg2W-fIiE01IoEa3bBm3W4" +
    "aEZHX5Ieaqg2WpkIqY1d3qSkHsCrKuFWFdEeFff1r1t9z1LnCMgnlg2ulsIcY1lOW7e7x2Z7iFf4iEWEtMf3Se5p4x3xPgFi" +
    "5W4Aujvg2yssIYFt4t3q8uDg3nHw98-kmi2mebLa5Z6oGqFZ5w3y1Ytwi2kmcLaEZEuIq2pEt6s5vPY5s6g4fAc8i5Et8y7d" +
    "1aLmF0wGfDw4bAuDzEjEe1gDW6n1jCsBmBm3-7p6s4u8mIb1W1o70Uv9k1w9k80a3Z2y7pb1tIjNo3Aiyii2sibLY6_Ai3mB" +
    "i8Uo2eJEyYvi2qbaLsFf8nAp2y4z5WRi7v3kFjLv9CgYhi2qmvK-MZHWEW3zLcRl7Ap1vDAksjg2oeXJm9nDaCPWIcCl7yE8" +
    "etgf2YewLi8Z5cDy8v6kJOsXtg2eltIa4x4e6o9cCX5-Nw9yKx4X5u9k6o4ba1r5pIqJbCBYAX8Cimzg2cvtIuBW1W5h8Y1i" +
    "Ek7q3vAi3EeZlf2ivmJi7h8kRe1YBwItOe40j8pKp1",
  ],
  [9, 3, 1,
    "W4-u1erXj2oujLuCt6b9zBgNn3xHw1m5xFyAo5aDvAu6q5x8s4W7Y9-3i2b1k20p2n4UZ6u6s3JBg3a4t8u29Ok3-AAy6nAj" +
    "8l5aB_2g2jBmHs6W6rFZa1dJkGDb9tCjAj3hDcCx5zFkFvAf9XAuCy1c1x8s9n1iFu3q4wNhAY6a7s39iFcFlMd5W8aAuCj4" +
    "dAk5a6mEr5bIv6n6ZD-6x7x4l8u8X6n8j7k2_IuAvGZFp3ZOZPaCx9wi1oBe5p8z4o9YHd1w8o7h8f8eLrEaHeKp1-8q2j7a" +
    "5q50WPuD0n7z45jIu7e5-KdC-Io7kCf1hOj7y5p3dJe5-3v7eCHXE0i5hFZCsQnIRpFfAX3dOj2o5xCr3_EzQiMt3X7t2kIZ" +
    "Bx9Vs6b8qJl1_7h4eb1rIZx1sFhEsBW1pCcFz1gCjCjd1YG_2m9dDb8yBo8a1aF_RW8Gl6XGYGh8xBeBj7t5n5o5p9b6k8_B" +
    "dEW9pEcAs2_5t4eCh5TcAq3Y6x2z5WDe7xBX7El8gBc2pBp7-CZ2m3z7c7u4b6j5z2g1W8r7cKw5jHvApi1wDdNij1m7WGZB" +
    "-6t6WIz7Z1Z5Y9nAh5b1fNZ5p8x7k1f3fGw8lKZ5l3-Al6aDw7WBt5zF0h9ZNuEe3Y9vLsCY4WY1h8h6pCW5h4oJi9Lm8cCp" +
    "6Lj9sF_1vAd3q8p4qZ1yPvDpM_LrEg6v9p6j5oDzGpENaHbEcGW9QXAkCX5vPz4c7XDbHz1WA_BXEX2k7j8wMgF_3b4s8r3a" +
    "4zHd9b7y7bHuLkIoSd4X4mCq7W4f6s4-Bi6j2eRiIu3mBmBW8r6f2y6cc1-GxOeA-Ur1z5j8kCwAz9W9wGa8v3oBp8_3-G-8" +
    "h5-4g2ur1cCqCaIj2vHUv6hDaCnUv2zBk6c2X8lA-4lY1X7x6yD7HdBcOCmOxHx8-KqEs5X1v5WOj5yAY6b8eRyB_IeFOZ9i" +
    "Gi9W9g6YV-8z3a2-8dHq2mIwLX9c9fH1j4g3VW8q1l7YFRmHx1o1j8Js8YLu6cByHoJw1oJiOa9_8uRm2gRYd1q9o1W4XC-7" +
    "i3YHZAu6wBmEg1u3ZNc7h3p7r1XBnQpIf2f2aa1jIX4tFZVo5_Hj8l9pGoHvDxBVnKZEw3rMrX1s6_B-Eb4-Tk7mAt9c6mCs" +
    "5lBmFm1iHlE_9d9WLp7Sf8m8h1d6b4oDd4y5q9hDi4cDy1d7W6qBm2f2y4oQz5o5o5h8gA-EDa7WB-Av4f5oAm9kCpg1q6kH" +
    "0a7aBlY1ZBaHoMiAm3i1d9kL0m6v6wAw8e9tAyJ-Bb6-N_Na6g2e5sGj4fAm7y1-AtJX6g2-5ZDo1t2iBbLe8y1m8bCoDgIW" +
    "HpQo8aGv3Y6aDiKqAlMIjOaG-Tl9gKy5w1y7g2r6qRy1y3uLYFm2Ji6g5vRkDb1tC_JkLx1w9lF_8z2g8x16x8a8k4LlAe6f" +
    "1rQ_HY1vBi6W5gBh9vH5q6fBd6nAYHjHt3wAY9o2YTZGa3W7x6C-7s7x7HY2yCx9a8sDE_9g2z5cCY7c7cBn7t4q7uDWNqSx" +
    "LYf1yEvCe2-7c2x9oGyEcENiJY9a8x4iAZCGs3u1f6z1p4r6hAm5-4u2zOElFfHh5u4zFhAv5m4W6Y7zGW2bCsF-EYBZLkGg" +
    "2Z7n5z2i3-B-BW38oGkEvTYLi2zJj4e9lBuJYCn3qCW5vBsCu7dDe9sEx7aMkMr5yKq7x3k1tGmLWDa9dMq4sDY2ZD-6n1yK" +
    "-Ew3z9yECvCvJo8t7xN7Y8pAfJnHs5zIeExCb5Ac2f9gE_9bDrGkAf1c3vCmKj3gDy8Z5-IsSy6t3rJw7tMgH5q2W7iBt5m6" +
    "Y8w4nEgMm5bGyCaFkDb6kIYBcNhAc6x7f5h4e9ZPLzJbCm4b3bDC3mCvGY4_ByLY2m8wEq46eUrW1e4kSsLr3aNeHh8h5Z8c" +
    "8b9cBuAqC_BW9uCu6l8k6kHrDaHZCv1q5e7wHX43c8Y3r7j8t4y8X3u7yPqDq7y4z1tBl8d5dQy9d4_7d9Y9vEZEhCeHZJaJ" +
    "Nj3Z6eOe4pCj5i6h7l5j1k6k1Ou3-BvCeEaDWTl9r3-QcRg6u3X7oDq2d6l6s9rIo5kAqBZ2DkEWDe5n3g8wANw8xEz6j7u9" +
    "q1W3t9XUCv5r5u6_8qOf74W9o4hAYCRSeDa6lEqKj1ZVn9aG_CY8y2tAZ7l4g4Y1_9rJcIdFfAaVf7Pz9b9f1mC8q8nJmGb2" +
    "m7eBbAs7yCm1p5w4W7OVgFtJy3uQo7i2kMu6x6-5oBXKeFe1vFfFx9h2wMgBsDt6e6sBsMnMe30u7-a1n4l1Y6Y9X3-2uAmB" +
    "e3vCg8Y3a6XHe5-C4t2mBx3i6Ld5l4n2n9s2W3x9tX1z7l8nChEp6i9e9d3e5Y8y2fBy6uy1kFu5q6i3z3y1q3h8g2f9sCYF" +
    "l4i6m8oKv8qCqDc5tGWNZ1xBl5Pn9gLm1nEv9ec1i9ZKs3kFW6fGcBb1oAj8Iy8m7dIEyGm5vKyQaCsH-Dj1pAl9q5zI-7f1" +
    "j2tFoDd3f6a2c4e7oDw1p1d9c9Om4hBa7y4f4YAeCm5k6rLf9_5u5_5oBy5o9lAa4k7oNx1gBuCx1ZDq8h1zCnBwV0vPz9WA" +
    "v2b6j4oBbEx6Z2cEl6t5v5Y6x9wDYSp2kGY8W3bDk6i6r7f6j5t1wK_9k2x9JuBw4i8t5g2d4-Jk4i8x5s6sQs6l2j6jOqAG" +
    "WDYJY4rHs5sFW9d1_7fEu9ZVo7s4X5s4a8Ff6i6gLx4p8wLo7Cq6lJe6iQwGwA0Y8a2v4Y6e7EtDoGY1c4dBeFW5a3wBpCa9" +
    "-5iCqA-1_GoMmQ_OmPc4i5sCmFm4o1-Ny3r5mCmJRo8hBc1sGaD4eK-Ck8YBr6aMeNkHg2zAy9YBgLAaAl6a1iBm2j4e4q9u" +
    "4x8l2b6v1w2y7Z6t1v7cGYMjE_5y5oHwFbNwDYMt3ZKoSgJvCuCZLf1fDuOqBt8y1c7m5r6i5y9X2e1uAf7j33w5w9n1VWX1" +
    "e7wCfEgSoMqSw3wW1W7-5X2aMuCkBn1eBwFwSz9-1i9mGh9cIkIeEq7aLX5Y1u8-7r_10Z8h5XHi5pT0b1p20q2Zep10d2Z5" +
    "hCZ7bDu8bp1nEhW2So6nOzL_r1_CjFxLY6m5XFk7a7e7Z5cGcGWMwy1uQ_2u6kBkIX5b3XX1WA-2y6z6gY1eDuDf9Ym1c7y6" +
    "e7-s1r1va10ZIZ8tDzJbf1c1rIpDax1dOn1hUaBp1v8X7nIuRnX1-7zW1Z5l8e6v6n7q2fPrZ1Xc1nc1um1q9oArFk2XBmHm" +
    "Pzo1oM_Kjz1pb1k6l4v4n5o5o1z5t8iW1jJY2i5u7b5kj2w9mFtTpQ-GdCr2tBlPFc7jLm1t9_9dQX1j3z9f7W8pQ_j1l7G7" +
    "zAWCLtQr8Z2X8gDk5zDfBsGpIjKs1XJXl1W5z5vL-1h9_KW3d5e28b1c5w4w1-Dv4bE-3Z3X1g2l4z6b2_8i7j7rQk9H6w6U" +
    "jAu7V-8-9u6n5t68d3hBmOmCr2pDbCz3c4j9WFp6uNZW1gQX3fHx9aEh7bOZJq4dAtFDBkAn6KaAuCp5-6_8b4y8y8z6e2hB" +
    "lFT-9_DZ1c5sEhDZ4u8sf1dCZ6X3xDXIq8x7v3h5-8d8v4Eyhok2-hjLeJrDq3o8j5jEa9Rd3wE-6s9Coauk2qijLqc1_Ob8" +
    "WCWAq5h7X4fDYJAiedk2cneLsEtAs7w9sIs1bQc9a1yjzi2WmYLyJj2iGe85u7mAb2p4cAsBqCv7k4s2W6zW1mEx1tCWCCW5" +
    "rFi7d1bEpErIa3v3x7wKx1i3sr-i2qdWLuHhPcHc6l9vHwJo3Z3p5wFw1Tb6eLw6Z8o6mf1q4f2mBmK0_4W6YBb2t2e7k8n8" +
    "W2oFq1nDo9X2Hy8qIsHn4g8u8w8z8u6yG9_4gKZPoIo3i4lHt3j8w7-1g9lX1oBl7h4y7fCXAhGWAiEg6Z8nAdCtBW9j8b9i" +
    "7j6pEd7-BnIz3w3z4bW1i2WRh3iEf91k1sBrBpIzY1pFu6jA_FVCwnzi2kkXL-6hDcHYEt9Kw6i5X7c4Awizi2coyKkLt3y6" +
    "k8bCkAy1v6a1ojfj2km_Ko2vX1gGn2m7lAl3q7i6O-4_7t9r1gAj7cRt3X2eBoQpAz9W8s6m7nJeCt5-RbIqDvNCOqhek2qm" +
    "aLo8l1Y3pAv6Rq7l3aDWAyFr4W6kClFh9j5o4c6k4zPm8Qi_Zj2uncLqb1z9Y6q4p4Z5YCx2cFg5_7Z6a5PsIWRjHyFln1fA" +
    "b8ZAk5R8qrZj2YkbLu7X6cDeAb2-AMuvXj2gYtLYBZDmUYRv9i6d3_9XCe8q4z8_6i3W1x5_9Bq8f58i_zj2yffLmHj9oGoC" +
    "dMo6OqY-i2areLqMdX1wFq34WKeDf4a6q9_9gCaEAj9oBrHW1GbKhHi6SafZk2sYfLs4jIaKt3iBq8kf1vCbLgEe8yDXHs8c" +
    "5i5hGv9o1t9r8SwCgY1tLn7E-v_j2gmWLy9Bn9p8gCZ6c7cR_DY3W2dAIcezi2cuzKoOzAc3e9c4j9o6q6-Ap5b4yMpL_4dF" +
    "a8Qwujj2s__KY8v8X7bCWEq4Z9n7WBp5uBl3-CuA-C9x8u8WAgCf3u5z5xCW1ophj2kp-KeQhCsN-5w6dGsEoEyAz7r1iCs9" +
    "a1Um8n9j5v5e8dF_2f9w8fFXFpDi7p5r88gqlj2kk-KWAjG-QcEXLwAOc-uj2-cYLuDf5h9tB-6j8gY1W7x2-8lRk5qAGZAo" +
    "7YCw5t3k5pB3Ok_ik2kjdLy8l7z3h8qPm3xCsSj5t2g3a6_Bz2kCt9v7g3b4p9b3eB8c_Xj2cxgLgPxIl6-Jb8-4AYYWj2cn" +
    "bLkIv5g8yCb6W5r9tCCsrwj2qYaLy1x7e8Y4Ij8yGw5h8k8Oaevj2qwWLWMRrEZ2cJd7VXDWU-BPoAbKgGp1n7hCz1W5k4XM" +
    "i6MmY-j2uoYLkNv7h5j6q9r3x3h4yNX2v5Z6wLW4zJY9m9LbFqQIypdj2kwxKYPpCv1yAiKf4p8oAuDs2rAmCbY1o5i8v8Gg" +
    "n-i2skdLaSx4k7fCYGw2l4wAk9a7dGmBSf9Ieazi2aiaLc1rL-8Hx7l5c4bEcPq4r3YLnDa4W4uBOyucj2u-wKa5jGg7BgOo" +
    "8mGwGo8XAAi9-7r7g5W5vOg8n7d5dKsCW1gx-i2qqhLk5r5gGY5q7_7b8o2w2pFZ7lEgDg5h1u9uMc3DyCX8a50b8d5u2k3y" +
    "FjNi4UW-yi2uyeLs5_1w9e8j1r9gDZ8gPqCh3-AaAf3k2o8p9w2Y9o9rPmIf1zGZQ0b8vCe1ubmj2gZ_KoPn6u3_5x8d1-7t" +
    "3kEy6h1x8X9h2y2tAW9mDcDm1j9e5s3c4aLb6XGWFjJj6t8cIb2j5j8m3Z4tCQkcfj2ozwKa6ZFi8s4Fn9a8t1a3qJs86nGW" +
    "HkIw6pOqAb7pBYAv20l8Egzyj2cYZLq6g2s6Z9iFwAk2b7YBg4pTqCE-_jk2klgLyAr8W3s7X8w8uAi5_3g5z8w1C-xqj2sd" +
    "yKqKn1n5a6y7s28sCZCk1e1qrzi2yxiLWGZ6_1o7sAY1BjAiJp1f3c4k9Y2h5-5k8w4rCs6kDX4c1-X1-Nc6XVl1pH_KZNd4" +
    "u4h4z8nAi9v4Oqohj2yk_KoIw1b9zAi9p7gEmKsd1s7lBs6m1q6fG6cCW1j5iEvTZ78aisj2acvKi4rFqFi2z6-DGW-yi2co" +
    "-KY5b7gIk5kEp5xKiD_9d2-2d4x9Y3Gmc_i2-vaLqAv6p6n7c5hAwi1mGtAX1k1c9jLWD8cz-j2mpgLs4bAwDEl4kGAWxrj2" +
    "WZvKaCfOaJj5pHuGi2sF8wsXj2qZhLiGGf5kIb9QAsi_i2wmiLwh1ZJW3sDnCW8dM-4AwiYj2oe_KiKq4p9-4k3w6rBX4KeW" +
    "Wj2whjLy2ZFgi1p8x1fMW9a6o7t8mBgD_IWPHkF_W1i8Y1-g-j2edaLoOxIsX1X3Ew7ZAq3oBiY1pEo6j2WGhCc4WCa5v1Z6" +
    "a8v1x5wDrQ-5oGXRXQbLq1rCSkljj2glxKs7f2z6h5w5j7y6q9q7bAoLk2s6iCX4g8v7l1-2uHdCm2fLlA9dEo1uhXj2speL" +
    "mMX5q8eAmY1n3w8f9nBZ8YEf5mEWCbAgJhQo1w6g4d5a6W8X2b2i7gEp2i1Y7pOe5d8i9jBj7sEZFnGEc1hEb6-5b4p9nIg4" +
    "Cag-k2mqzKq7h9mLyHdCs2w1v7v4g7u2svwk2mXwKaAqA-Bn9a7Y68bIm9w6QWCo5v7WEg9X5c6oHs2h5y8c72h1gCa8v1p4" +
    "y8k5o6X9Kq3e8s6v3d1yGwH-2f6yMuMs8t2YDh8f5rBc6o1dE_5a8Z2r7f3iCk6c7n8v4Z1gC_4Z4jCa9cExEW1bG_6cHlEt" +
    "8FcCXLhDo3eLnEk4Moczk2ei-KyFSOt7a6-2X4x5y5g3n5p4Y8Tj4WKX4p6fEY7k7a_xk2ka_KgAl7eHo4q7v8t1u6i4n91W" +
    "B-6d1XDw5c9w5Z7i6i8X5Y9o6t6z9i4r9k4g3x7h6o7l1_1j6y6kCw3v3l3gCi5x3s5gAn2vAmDa7p9jB-ChAzA_1w6jBZD4" +
    "c7pBm7Y6h2z8sBeAt6i4yBp3r9WGgQz1p4Y4m8eDr8_8_1q6z3dC_Ea3uHi9dBq6Z1qBWBr3w4oIx8vArK_5gHaGr2Y9r5d5" +
    "w1yDoA_6zAsEup1ei1t3s4oBc8z4o6WBSa4qNp5g9zAj3rCY9iFz2_6WCq8fBWCe2h5i6qCWBXGu5m9d1oAkAf8R-5-9xBx6" +
    "b2-8a7y4v6b3_4i7z3n5Z5-8l5n8vFHiCvBpGc3lFzHi8b6fm1q4n8fa1pClGy5Z4Y7k7w4tBu8S2tAiANdAr2x1m4j6bCh4" +
    "c7fLZa1w4zCeEw9s4v8v7a2Z3vCtCc5g4f8j6z1Y9x5d88w2tQtEt3b1p7n4W98WvZj2sycLe6Z9k9YGjCe9c6idjk2WcfLk" +
    "5ZMkFd3s2zGeBq7p2W7wO8k9qMg6ZEz6_3-Fv6oBt9jBg9vBr6t2nEzPf4y2r7WGy6j8fCiQs6Y2f8fDZ1l1_CwIz5jEl5j4" +
    "xCqa1w3w3u3pDy9q4Y4qRg1w2b6W3w6XIc1z8yDs4s8eHk4r2gHYEv2c2b7e9u94vAcJv4rDmMi3i6_DY2w9-7aBX4_6oDoC" +
    "a2f3e6u8WAx7x5vCg6_5fGVq8n6v4y4k5p5Z2e5k4Z5m2YDo3l4m8i8g2z3kHa6X2fKWPReBs86Z3u5gCo7_5k8fNg5W6b4t" +
    "ArGY93j5t3a5x6rDy4u4z5d8Cx2rJpAW6IxALa8_Gx2Qm7hBvAoNxX1cJqCzAvFl8m2Qd6bOcH_BbArPsFbHx7Y4l4x5a2Ck" +
    "ylk2kZhLyNk3W1aQv8vEtAAy5v3Ged-j2adgLItAoZ1p6q7X9m1oLb7W6fHCf4eCQYc-i2oWdLkBr9n7d6a3vJmf1wBg4lHY" +
    "HIi4YFhDWLbAv3dCWClMg2v4d7AadXj2cZgLg9x8YDs2f2iDzEo1EWzmj2i-WLi7h3s2xHcEY3IXFq8uDf6mG",
  ],
  [0, 4, 0, ""],
  [1, 4, 0, ""],
  [2, 4, 0, ""],
  [3, 4, 0, ""],
  [4, 4, 0, ""],
  [5, 4, 0, ""],
  [6, 4, 0, ""],
  [7, 4, 1,
    "6ib1Woob2Wa_LWcr300wxRp9r6tNo1_6f5e7b7r9_7lw1z9i7dFiFb5YJrL1_LdEZMpNxDhAi2q8d3z2h5rUvBbNhOPfClW3" +
    "fD_4m5zIn8p1ZRx5a4c4eX2XVDz1jRX9_5y3x2rAtEe82rQXPzs140q8lR0mRs5cf1oX1oPhHfI0m6t5iH4j2oCqAGl4i5c8" +
    "-8n8sHi4lCrr1_1X1uERlHXx1s1yIvEn3n5w9c1v8Z3m4d6iA_4jAd5X3o6_6sBfJyK_GvNj8pCl3g8ySeb1pEy2s4q7ZTp2" +
    "rCiDi4jBlBx7pBxi1j1o6p4l7i8eh1wAoFZ9mRe9kLWm1qg1zl1ng1zAd3v4xBh7m9XCj2sl2sq1ll2bq1j1j1p9nJa8aH_8" +
    "q1q7YKu1uAm21y7e3WEp7bEy7vBr1BlCr5nExFa7g3i4rAVy4x5d9vBdEe7l6fRnP00h5tc1eRuc1q8yDZA-DsApBgEri1s6" +
    "mIc38YKrKv2d7gLh9q1y4uGoAh1X5aY1gOW6_HETYEkNz4dNa5X2eh1kCaUuRgT3WGif10j3w8e9Cb3b9Yj12c2s6r1r6oA3" +
    "p2i6u3j6qr1Ex7kFWAh9o7kQZFyJsY1n1le1i7YIW4t4i5yJb2w5yEn9j4c3cAdNyRrG_Rd80i2wAy5p2W2m9x7W4w9c5x2W" +
    "5jc1xDn3r8w1a6h4_5jOwBzFjCoEyEf9g8b4_3f3s9yLy3xKX1X5ob1nZ1cNhIEvKYZ1Y6u8bMa1yNg3zGuc1ub2wd1tc2jc" +
    "1hf1kPbIb7p6gEfSk1n3_Pm66KrBdIlArByBx5X8l4e8hBl9r3uGt7p1q4g6j6Z2mBeBf9w8h2t6l1-6bC3W5ZNf9v9z1eRn" +
    "ON_A_9kBX7fDFwGPvGd1c2v4lNrDYNnCrRVnCxM-4oPnBf1rGlHbKkCZAd3aAWSq9Qx5gAhb1w3XFpe1l6o9g7WAr2gIfAn5" +
    "_5g7X4h8r5iCtVz1iFi6p3e5hJv6X1c7tO-5nJl9m9z7XBs7y5i59wAz1z5de1o3s2iBaAh2r8m7v7zFk6kN_Ty7rHz3zQbY" +
    "1i6r7x8z9W2pW1JvA_EvAs1wAW9K0kd1a3YF_Fa6eCe2WCqKa6n1o2wHag1qf2mBe5xIj8r3f3q6DhQXk1lHo9kHr9pBhKXG" +
    "r7dRsCcb2uf2cDi4jDh4db2tf2_Mb3_7pAp9o5q90o8iCd7kB_Y1yGjAl2pNsHwp1ge1kq1cNjq1XNlSzFf9Y8c_2Wf1f7-9" +
    "nKd9Z2c9hW2jRZLg4lQtHX9Y8xEx9-7X8ff1ib1pDsQY3YHxX1WHiAu4p7oOpCyJl700cRfEw3gEc20mBlF-9W4q9WIq4Kr5" +
    "iu17vU8AwMqg154XHKcn1b82p1tRzE24iCw6x2f2qLlS2rAf83_Iz924YRtPy7gY3Y2_r2w1iJae1eCi9av1tHy5WAvX1m8k" +
    "3i8aZ1v8q2uAxh1YBcW1r1s6oFiQd7Z5XBWc1_Dw4a7j9W4sGoO_Fk4z3x8n6y1y3-8jMi6n9v8GWCdd1sBuDW80h6g-2XNq" +
    "2YAhg3cRYl1t6dIuj1m8_2kAda1yNx8X3yAy5w3Z6d2t1qAm8Z4lAw5t7uRaW1XBpW2qMpPgCy6c8dEk2z4sAYNrAZ1pAYv1" +
    "dEkFiKrZ1wH-6m9WABv7y1m7m5W2_5y8w3-5cCWCx8cJfJvFkIj7aCmDz9x6q8u4m2w4r7r1z4yBtHZ3-4oEaBzErAf8kCg2" +
    "u3d7gE-X1gBm7dKoCy2j6cJec1o6uW1t5s4Y9e7hDom1_TWLjd1WW1jX1Yf1t1cPdBYC-Dm4nc1-Jl92qPW9wBYe1oKNgAY7" +
    "f4p3l4y4-2Z1e3rEY6uMt2y4o7h9u3u2-4aMh8y4u7t9u3a3y4wLl8m3k5bAuBbKu6k5i3h5w7HeW1Y2pW1i6d5YPvBx5W8i" +
    "Go3ZCk9eJy3-9x9km2XDqX1g3ua1wOd4q3h1i3BmFw5vHg3t3X3t2b5h4q9m1d1fAYb2gLhu1jX1d5l8w8b1cGi4ke1oY1q2" +
    "n5mGaArAa9tDh1u9q8-B_8Wm1sOi5n5lh1_Na5Z7v4Y7kh1YO_AgBuy1Y-1Z8p5h7u8YBZ2s6eCmFg4e8jBi8Sl4r2qOgAj2" +
    "g6a8Hi6g9h5W1w7Ch3g8mCg9tKd3sLk8x5iEfBX8s3kCZBJm5kCr5y4z9zAiMkW2b8a6hHzIo7aBn5w6-Bc4-Bl8YOYx1bA0" +
    "iAEoGwf1u8f1o4W8Y8z5t5c8mOaDx6a7y7h6wFiGkc1w7uFf4OuDtAY5aBySeNWC3uAq3lEcEUv8FLq6gIX3aAy7t6s2y1o5" +
    "e5d6aBTm4e8W5x5i2q8i6r1u1zCY9eEwBN6o6a2Z7Ma7y6_56Y6aFq30yFx60y6o4-5n4x5xFY8l2Yf1kOf2rHY4eCeFvFm5" +
    "i2XFwIkj1u7g3w7b9g4-JwLmd1Y70ovb1_br30Aeaue2kvsMGl2mf1r5tS-Bf8o4c1ywee2ayvNGhUsTfFx7q8i1wa1l6w8c" +
    "A9k4vUyDpHdCr7wLn9iu1ea1YW1yo1t8uB_Al4i8pBfc1rZ1bRwW1xQ-2",
  ],
  [8, 4, 1,
    "-1eUWudf2Wa_Lss30yGy9W8WDf5s5y9g8Xi1o5_DkEnNo5n2qEbOgAyEv5qIq4b900qGmGbD6YJlAc9-Hj4cKqGgVWBIjLwB" +
    "w6sB_1EXBiSi4vHqHoC-Cj4aHaAf7k8qBi7_5XChAw3vAoOZEu3fJr64i2z7j9r3zPvf1eCc8q2_6pEn5s6SpJzOyKiBwEl4" +
    "l1z6g9-4w5Z5sCaBu5z2f5p2oRBeSgQkj1Qk3i4X9s3y6y5oBt5o9k5q3r9kGmFwEv3yKiBkSf1bHoBq7s6x9u5o2aJpCsK-" +
    "7g7KoHj6y1Z3fDSgAXEk3eBgEf8w9Y7aDqEn8qVc3hAwGzHa6l2WJiBm2o2-9a8h2z6g3-BwAmEf1r4gFuh1s6oGlAh3nBoE" +
    "b9X4vOuCf4p3j4mCw47qEyJyAvBcGs3mAeIz5uFcDzAcEg6u2t3g9kOYOx8-2Y7j3z4n3_Z1WGhIlCw3-Bp9c3-4q8rNWE_W" +
    "1rIhDi4eKo8ZMgKkQzGqDsBoBRXAwAeKp7lEsJaEj3c8Er6b3W8fGk6wL-2jJW7k2s7dB_4uGkAXCq8k5fCfFmG_I-9yCwF-" +
    "3AhBaCd3kFs4q7qBb7p6k4oGdAu5w9x2h2-D-7vKWIu3gr1kY1-7uLw6p3tAzGYa1YA7xFk7m1EwDoViCkY1m4YDp4_6f3wM" +
    "j2Mi9_Du1UaAeIqEiUp1-AwC2uT-Bs1v2xLgb1WNZ2w4uY1u7q4f3dJJ4pA_D_Ehc1n8b6_9wH0l4v7yRf6p2pAeE8hA-Hk8" +
    "i4eMn2Y1jEcR_4rCuIs1sQaz1YCwHkBd4w7uAiFax3-b1W7W6x9l2u7aBp9-7mGn2v6l1s4b6sEd4v5eSc7XKgGa1x4h9YJg" +
    "8_Dz7c5b6f6tM-8pAy2m9sVk7r5YAcKyBX5WNq6lMkFx1Y5aUeNW7c5YAp4gCnEa4aFr3i6bGuDa8p6p4g4_3nCz2SZApGc1" +
    "t6bNbVdi1mLZ8WNqLYS_4oAZ4fY1e2p9pFu9hCnEd4Y8r1v9x1g4r4uSY7wClAyDu5u6x7k1c6qg1r7uKqCz5s2e6-7yJl8U" +
    "y6yIq5z1iD_7X6e3k8lCk4-CyDwTh4OY7wDUj6ZQuDi2sCiFb9wGmCsIv3aMhFi4me1aD_n1xBZOy6xEXFjRn10m8n90o9w7" +
    "oRFk5gHwBf16qRz4Nn2-7o7Y2f3j7i6HqGwW1mq1l5u1-8fGy6k4y5eLa1iAcAk8t3XLYIX1wMzIl2s4qAzJw8ePa2vBWGiG" +
    "b2cAmCv4p1ZIo7x4o5sIm5NpDu2oC-g1-M-GzBYFWD_IgGp6p7fIo9p7f8f9g5fRhDfk1W4u1bIr9e5-2q9jAd4q4e3t6a4g" +
    "8o80p8i9q1q2n1x8kGfi1fJ_Tq8p2hFk1cExKn2hY1YDbB_9e9YIy8W2bNWFG_5fAk4Dd9pNe1Z5XGhEk1nFwRg7m8jGgCkN" +
    "m7v3-5e6w2lRsIo2z7_Gd6d4e3k6i1vMcA-7XHZd1d6q7z7dHZGZLj3s2t5na4fD-BfJvGeJ__1o8m6rHu7_1_5t3vAYA0z6" +
    "Z1kKm7gAv6c2rf1jQyMw1q9u9W6v4nF_5Ej6j9y5XPX5jt1qKrEWGk4gFvV-HpA_1y5mApBx4-BYEn80-6e6tAu3ka1W4ns1" +
    "kJiEfEvAnBZVx7_FXJo9oIho18vc1uCv8qOs8p1m4m7XJWDyFeJjFk99y7j9x8jSEc1-6gB4hBIuJMpJFe2m6WD8XD2x4zC6" +
    "f5_M-3vGkOdf1uHq7yGj6s8xW2Y6gClAdGPa1u9X2t9dr1wClq1ZW1Z7c6B_8x9-2w5i1f3c6bX1XNxm2n3jq1tZ1fu2z3x2" +
    "x4aGzCq7k8aHZ6wD-5tDd6w3pAw9Iu2qCi9z5Uv7fJh4YBj1_7HgBb8nJ4u1zPxX1p8W8r7zLtKdAo1a8l1n7EW4n4bPrJjj" +
    "1zERZ7Xm1t7r6r4-e2Wudf2kmkOYFs2c6m9g9NMXADeAgX1-8-6lAh6t1W9h5s6m2d7aJu4x4sb1uJmOw3eOuAu1m8Y5X6YI" +
    "kCj3k8qw2s4kGWGtFs3oHv3o8q8w7NsBmEhPk7w8VqCiDd8c2e6KZ7uIex1aPa1-AdE-7g6iCoCn6u6k7z5k9v7X5YAyExBe" +
    "8sIh4fCiBaJq9iM_3o5mMaCp6wCm5h3oBd9Dw3m7kd1YEmBWEfFa8oGl6w7W6a4WEWGWD4uJqe3kLYC3dBOc1c5oMf4k2y8f" +
    "Ga1Y6YAzy1b4W6g6qQf2x2oGl9q1oKg8jGm9u3YGaBj9i9W5f4u3W9eFf2p4s3r6p1hTk5z3h1m8yCK4W9eD_8w3gByAj9bC" +
    "kHo7z1g9mBZ7w4kA_1jAg3qJv3nJu6-BiCd3r7y7h1a4u5p6j3z1w6ql2y8zIjLYBm3d3j5k3k5eTx40m5XE68oEWFa5cHrN" +
    "-2m8eKs3PyDm3dRWW2rBv2aUqW1g2c1c6u2z7kAq1q1d8yDd3l4f6q9Z5uFkFy8fAZBt6n5jGm7kD-5Gj3Z9q3a9eOaCqEh7" +
    "2w9o4zBg1yELzAi9e9j5fHqE4r1wFa6rIu7k1_4uR-3jIm5Z1KmB8z9YFu4m3j5W1W6u6Mk3h5s5d9h5g9x3s9p5y2w1q7p5" +
    "t5xEm7qLw7oBx8n3aAkBtCu5Y7X8Di7-2X8w4aFQl4eJoIk5uNaRY8JZNrMi1hCcDb2hAhGmCh4h5j6X2k6p1jKkEnGl7l4X" +
    "3i5-2tAw7s9k1rAeKn7wa1X4o1y6l7nb1-5xReAdKv5kn1Y9vAd3z8sDuBg8j4_FzIcCb6lBzDqBgDw1ZDg7q8YGl7ZAfAlO" +
    "k3oAd3oE7aCyCWApCyj1Y6oAgEkBh6b50-4rBXLzTkh1nRr5z4wb1pTtDj6-6hBgOEn3t9f8g3lDfAYAh9xGlFhHTW4l8X7x" +
    "4a7Z1r85g6h4x2_8tIk5cGZCxEz4c7GXBX4y3d4pBo6a7_9bJaHnFTyIdIrHXGn8h1vCaFvMz8X1vAwMgBm1rAYFp9_2bNZ8" +
    "3-1cEx3lEdL7_4cRi5lVYY1h1_Bt1s8n1jSjInBoAgBlAZ6n4xUl4f3X5w9c1-5XBd5_LzSj6w8t8nCi7lDZDv1zExPbLhZ1" +
    "t5mR_MmB-4ba2dUq5XAjEk1b2bGj3mBxCpArPcDhIvIbMz1Uv9tDhBhRr5XJ-4_OnW1dEj3uAfQfL_EmRnJ6jEaJlEr5v6g4" +
    "vLwB_AyAY6sFd5c7WAl5z9nMn2WBxKh3f9vRdHbl1X2ZSzKxR-DZh2ZZ1oKlFhGj3q9h9nAXBWCz7mKiAx2a8g9r6kIyFr5-" +
    "5gEa7p3j8iDWCn8pAm7x2hEx4lFtN-Mk1wSdCkEi4Eo6oJt2q2Y8fBW4_2f5-4cAgAj8xEsNk7b5w1o9u3XGkTbASfDeOZ4s" +
    "BzLzAZ3i1n6q9k9oZ1I-6c9mHs1j3c7k3t6gDm8W3n7gIsFt5aLiU_FWHY5aPl8kTgEyb1a2tTp7pFrDr2-4j2n8j4m7nQd7" +
    "nb1WCtAl9uD_2dBc1f1XDl2m6h6Z8i8QX7d1Y9_6j6n9YBm4d4zDZJ_6pAoByCy6ZMv5o6d3z5d7w7y5q7t6XAf9vTk4xLj6" +
    "c2jAs8q3e5r9eEx2b9vDlK-3oApClEp7eApBuIo3y5XD-Gf9d3z5i5-5i6X5f6f5W8e3g2bE_GvE_4e5_Cr5e2j5ju1dD_r1" +
    "nNDa7XX1x1bKuLd7XB_A4fCXJb5m2e2f9qFOLhFhAl5vV0lSdCd4nAvIu2_BuB_Y1_5Y2n5lGX6j5pBc6XAsX1JdR_Ow2_J-" +
    "Hr5h7vAyAKX7l9hFFiDpBk2fLwd1l1WY1-g1dLzAm6wHsK5Kp7ySq1w8yEcNq4qIj6s5W8y9X9gg1m7m6r6gX1wRp4c4aJm8" +
    "aHKgLrBqPQk4s8s8j7sDYX1ZToBXGf3w1w8rPv9m7i4Z3y8WCo8W8j3mDoDg2y8xJW5iIq5Z6-2uCX6i2i7c4Z7e5Y8-8Z2_" +
    "4j8WZ1m4t8kAp9d6dBa7ZBmFuy1vJqDdSb6j2eHGy4v5b7h3oMv8mW1WHdBNa3yJjJo1dIYEv1mAse1X7s5bBq6k3f5iDxBY" +
    "9c7-3iZ1dJy9mIh5k2aOq9yX1tA_Lgg1uCpAi2k6a1n7YHa1Z2Y7mMyDqVu3bc1Y4pLWKWOb8Y5oQwf1kOs2h5w60x7o5a9w" +
    "2m3jDc2YGsLo3z1-7aEYAZ7cBy7b1kGkHk7hDc7s5hGiNYKjG-Eu7v7YFo8b4y4Y7u1zDs4sGu2t5cFk6t2uFwd16Qf9mQBu" +
    "2wBYHTaNeIPgDi69pBqAk6-4c7z4b1fFYVoCZ3k8-8z1e5aFaAi4b5w7aKrDyCg9f6i3c6w5mDv5cn1cIfV-NkLdGYDi6c5z" +
    "Bg8-2t3sDs9ZASoFka1y9i3j9wTiCWAz5Hq7gBj1dCq3a9W7eLTrSgG-Fn2p3wA-8b7Y2w7W1pAWB8e6lCX3sFkNi4m8f8gD" +
    "cLK_CYJ_CWGYCmMd22i5Uv8-6u4Y4p9p1sPuBISf7JW6gBj4iLo6bDk6s5g9p9k6iDg4n6a8WKD7c5w6n6cZ1K_2yFwSSo6f" +
    "Eb7p1e3XFya1gAh6iBWJkCkVw1c6d8n4XGiEYBW1YBcHd7yPgHX4cKwCg2dEYEo8W7o5nHc80gFrJir2qFgn2x8k4v7qQX5k" +
    "c2oHtDbPYH-TfEta1oQvJe4q6bFoBi6u4iAjBu2WBpDgA-Dd5z8eJW9h5s7qQu5j1Z7jAyOwFv1oIa7Ik4yEkj1iHpJuGYKd" +
    "Gl5r8-X1mI-6yCWAh3GrFp2g6nIdGcCo1pQhDkOvX1-9mBa1hDy8n1k4yBr1jAiGvGf3ZFu3WFW4bKqGmBvFxCaGpBpFmBwD" +
    "h2e6kCmGjAiDw6p5v9i8R2y8m4z9e6a6f3h6oJh2l5x5uEXOn6r9qGu4oMXCW1XBYHW4BnIx7PZ2jEpBj9kDXCv7rAmFPb4w" +
    "BsNi5aFwGiVK_Dc9cIk7g3kApN5WHk89cGa9w1jFWNbJr2f3z6Qs8oNY2Js7y4r4kF-GrDfMmEzMiIkC0jDya1rCg4nAqMnA" +
    "f7t7o7t7b9hEm5v5_Jp4WBZ2ZDl7g7_6dZ1bIeQ3xCv6w7pDtDRn9dGePW7wRmIKm7oBz2w7q6hFa4a7y3p9cKqEw2zCa4x3" +
    "kEa6wFYM_4F-IYFrEu1pF-W1WKl3xJaOp7z3pHm9-96pDw9n7wz1e2j3YAwPk9W9YPn9Xg1YLd9-9pQYNu1w5kCc6r5-NY9q" +
    "8yE2x9oOqHsHy3m6z5p5TuB_1zP_2nKZo1XY1lNe6bC-B0p9f2Rr9gCXPq5k8ea1b3-HY9_CZEdURm4jZ1wAZ6WKu8s3l4xY" +
    "1pGh1z9k9o1u4n8Z8u4dEvCc5XInCaAjJrBiMtF_W1iD-4nEdQlCo8DXFZW1a9j7vFh3uAd3dAj8oA7tDX1tb1zo1aMv3_g1" +
    "k4V_8w4i8gEf1z8hBaAl1rGZKdFo3e2i5n2n5eFz3nEvW1s2bCvIk5aCzEsJuBhKtEw4b7nBlHi8lGdGjIWMsC0dOi7z3ma1" +
    "-5b6u6i8_2e5qDbEaQq9Z4e4m7x1zIc9Y8t6pAa2t4Y9a9x8fAq7l1_I_Qyd1vLqK-CYm1u30s8sDt8c4fKhj1W70_6W80_7" +
    "p6tDsDnKjOhY1sA0d8zMl6nC00uA_A0i9hJpIt5zJiVbBzAqErEd5He7_6l2bFlKw5a4WEx5ZFXVb5W9Z8k1k8YMy4wBb5bS" +
    "f8g7d2X8xAj90_8eHnDb7dNaAfBx2kO_6dBjQcFj4c4XMZSdOaAnAdF0PoDuBs3r9Cfe1hv1XRnKYElJz8vV-BpEw8a4Z4nC" +
    "cKf6gQcBqGf2t4_2g9v4rR-2r2r8pBX2iBf5vMf45uFvMBW4c5n9K0kAlh1rc1kAw6uDv3fQbAp7mCza1dVlY1w1z9p6-h2f" +
    "Kao1Y6kKaKj1p9cJf3cs1dX1mAu7-Fx5wq2yLj1p9eE_1r9q9WB00b8sAb4mQs2YAx9ZCk2bFZBm2lKX5y7z7j6BaBxIiAbb" +
    "1l9n8q5j6nHu7bLyHg3v8vAkJ8xBl8u4Y6hg1r8p1kFhC9pKvFfJW2tCtJq8x1oAmBq6l5v5rFwCh6cMa3eDlHqVf7i9gAx5" +
    "s4aB0j6nAgHf3yY1wGhBmAeGx5X8y6oEaAvAk9W6a2kFhCZCn3d2ZBYY1z7r6j8WCp4fj1ZPX9vCkIk6sPfCrAwAoAkF0lBY" +
    "Fw3zBxDq3v5uJYH-Dj4d5-3-6kEcGk2r6g8mZ1_4z3d7-8a3i2vFnIZCj5e8j1bJjNUp2n7cK0XMp7o5z8XFr3bGvIgFfCm3" +
    "xDkAi5X9m6-Bq6z4w7w94n1y7iY1OxASw7o4aUx8-RWq1PtHY9n7iELp9c6sFkCa3b8wCX2jDh7WY1b4t4w9u7WDnBVl2s7o" +
    "QwBr9j1t8qFgGg3x5oFs9yBwRz3YOuEg2yDf5nBj4a5jDp7m4sNkBMj4o8d7q1v2X8x9gAw4g9lQXGrVqFnFuKeCm1i1e9wG" +
    "fCuBY1g1Y7m3f9WLy3i5lBs5W4h2zAsCv3f5wGuPo3cFpGyUa1Z6f5m9DXDl3Z8rFaDZ9mDy6i1_6fHn9qC-4iPtItFx7eRb" +
    "2nPlHtAwGg9jHYOk8qKZLzBn2Y8XF-b1-CsIz30-ln2_br308yyhf2Wa_LYO0q4s8X5g5A-Wjf2ed_Lo1d3cM0n1e7dCm2Cy" +
    "vhf2yb-MYi1t6hCuLW6e4db1z2iI_4CsZsf2ghfNq6f7m4-7oGRzHm5t5eIKqXrf2e_bNmQfHt3bLk6v4t6j4iNhEm3cKtLk" +
    "Ky3g9n6y9Gqefi2onYNaId6oGYMrJd1q9_4_3b9dGg7e3x4Aypsi2ow_Mo4tDgIx1x5s4c7yEW1czai2yhmNcIz4t7W6a5q5" +
    "q5z5cBY4aLnEaCr22y8q1x8sBs2xDiNvY1cDp9dErFDs3dAEWwYi2-sYNoFvDeI-6j1uBY9w5nEs6nG_HMomji2igWNs6f4q" +
    "Pc8ym1ef1pX1rBUt9l8s6m2x7x4y5XDl3a2d6CevXi2spbNaHrTgW1f5sAYHePYCvHoD8-Yai2slXNePW5u1k7pIJCoWii2o" +
    "bYNYBt1r4_7eNwJqACr4s8K--ei2uioNaJY6k8kJbEz5j6yCo3r8n7h9kGGd8j8v6u3C-_wg2ef-Nw8t5wc1a4h7lHsb1-GX" +
    "8eAMkbXh2uyZOaF_1m2ZCyDr2ePyN_HgC_Fv2n2q9x7h7q9h8jF0Ksyqg2-fzNy1ZFyA_8gGa5u2-CYMx6bCsLaF-Bjd1x8j" +
    "4ZBGuvsf2apsOqZ1m8f1cDZEe7c2v7bB8g3XAp94o1qq_f2eYaO2r8iFt2c2bEi70s5wFYBzBZ4p5uf1cMcm1zAuY2qm1NaF" +
    "jKqShUSd6Z6a94k1b9XBd8jY1j9rr1Gv6h30dFhJ0BdAxKd6KwjXi2-ZaOcBmAYHX7y1eAq5h9kEf2YHsIzHa6Kj8pVa28ua" +
    "Zi2YzZOq4bEW9q3m6kI8ehXi2sgYOw5X7YEc2n5oFGWjvh2yqfOs3rAeOt4YKqByFkf2lCc3vMtAk3zUAufZh2mjYOsJbCBe" +
    "8iAAfTs9IiWbh2gexNyIl48dArBa9b5tEw5zA-TcHzBiGvOe3Qsjug2co_Ncm1tHk4pA-5eAyl1l9qDg9vTkA_Tx5tKcDZ6f" +
    "8d6oDZAhAb3o88mlyg2anwNwGxHwJ8zOqLCwn-h2ayeOWDy3yj1XVdCzAwKY5fr1Wg1Mqccg2aeyNuStLgJWAxUkPoKbKZEg" +
    "2Z8eDe3p9z6i9h7X6yHvA",
  ],
  [9, 4, 1,
    "e1ek1W-yi2YwYNiNx4s1qBu2i2u1d47u5p5y3Z7i4sDa7b6ZBy4z2Y1_1Mv6b6d2-8m13Z7f94aKf8E_CmGp2t5rGuJx6oAy" +
    "5d7t5eGj1e8aOXDkQd2e8Y4jBJk5sT-CgRY3iIn6wa1iKqh1-Bz2WA-InAhBj8kCnFqIh4YCc9_Av9W9rFmk1bDmGXIwF0s7" +
    "uCsIx1sCwAz3mDuD-40ZGsD0lAf2b3_Kq5Lk3nW1X9j7y7bPx7l7n7wNo7mOZ6iOhLY7n4zHxMq50z7bUsDXBz4u7bAn2xj1" +
    "eAv6f7_4oFtUsVZW1h6r3q3xCc7DZ73a1jJqIe5vDi3oO0j7d4w4x6xRr4x5XCwJrFd9Z6wD5TqCu8dPz6IJcAlF1PnDy90t" +
    "9t7wTzMti1l5Wo1Nx6i4e8z1WKuLwDZ2mEqBf5Z7Y5r3r7W2lGpLfCZ3c4v6nMz5WP0-GzFeb10rQnAbf1BtDXOhGz5q1hAm" +
    "Cn4y1pHmCY4lCtLkKw3g9r5pEp8sCr7a7vHqEYM_73uKw6_6n6x2ja1gEpBr3XGYO2-Aj8cBa8v5_7YJQoMiRLwCe2pB_BlJ" +
    "-Fv1fEc1_CfCjSf2z1e5xEj7qUb8l6l2e98wDpPy7g1y2p9hJx2n2a8a5c1tBmFy5rEW2b8i5pCs7d2ud2aFg6kFzBqDuFX7" +
    "o8jVhCo3fY1nAX8ZAnZ1h6t4zLW90nE_A0s7x7t40Ya1d9kN_Bq5_6ePdr1WGZ8X2c700j8_N0j3r6jRs60sAck1d2bVm2dh" +
    "1sLlCX1zQiIpNrRYKdMs1zLxCzA0yUvIW2X7iGpFc7Jn6rn1t7g2f9qUd2c5d7hBz5ZMy7f1p7yACu5XEkDe4W5tBeIo6y1d" +
    "6fAZ5eH_9rMh6e1n7XLn2y3XCX9j5g6pCXFcCk3e8hAY1p9bDiClIX8s4ZMnCx2uFoLu7bGq4yDiOqBY5pJeHW8wMbDg4q8m" +
    "2Lu7XDt9g5_c1lNd2x9m8xa1_DkAvIlCfGc7Z4X7x9p3wIbDw3g6dCnIpOe3Z7dFt1aEzJr8zKiJqEd6gE-Fu2cSxAx5fCcD" +
    "Kj3Z7fW1q3dCp8u5ZGeKZ3sVeId2oAYAh2wFkBl9pPo2dCYC4o7z9e2rJnAp1W6rRiQgPgHu4zDm4uAWBdDWBu3YUuD_R0bS" +
    "ou1lJXIq6eBiKo5Wb1i6df1oDbAxJbEYDZK_4ZGeC_2b2v7aEe8gGl9dIq6n8jAj4y3q9Xp1Wm1WSeAv3xEJd3h9-90dVZ6p" +
    "JdDt9bPqDf1uAe90rEcHfCWOe1e8n6pMy2Zc1dGqBZHaAu19vEg8f6pBbHy5lNd9r9q1n6y2aBqGr1jBp2fDzGxF2o1hJm8M" +
    "z4i7m8q6WGz2u9lByCi6b1_8YBy1sCXKYKX1i2X6bIb4e6c1k2ZFqMjEd6v1g4dFYb1x2S0cCu90w9eMo7Y5n7kMgEuDc10t" +
    "7zs1_Dz5fDaep100aHh1qEo7_2P-AmLi6qDcOjQaE3gNnFsFw9yEp9-Ke4an1w6aFd6o1-5By1d2wMcX1a2Yj1wC-GdAeVZE" +
    "w2j1cb1wFyTqDg7j1b6mCgHl5ga1u6m6td1wh2u3sUX8aQq6yFx5oDs3YGa9i3lVkPX3wMnDqHv7Z2u5o4b5ma1k9-5_HsHQ" +
    "iAzb1cRxAmOq3-Aza1YMj6aPpQkPpCx3-6i8y8_3rMoPw5yDx4kD_g1wW1c7eOxh1mg1x4h8g5e9vt2qd2_AoUhNoFvHkUzK" +
    "WHk3g9dSYIt9aBW3i6rKWHpFtLYFoMnSsRs8eIr8aDr4l6Z9SW9s6dD0u7s7yBz6HY6ZQwQr5qSZOkRHyFZX1eZ1b2-9m7c3" +
    "pQiVf8gY1xZ1qc1-6e8f5uFnJu4wKv1g2kGjn1iPt4kId7Qu3ZAx5X4ri1n7l2g9eCw5dc1WQzBiKhc1WMdAr5ZOW6hX1yVq" +
    "1wAbEd2XEWCn6iAc6w4hMh2q3uArIi4Y2e7pTYJo80lHiNlJ_1qDmAr7gBZOFw3aIz8d9zGW4nHr8jd1sZ1fBf8ve1DxGoBr" +
    "DgNZ4nRfCx1XNqLdBz4c9Y6dKoDX7cN-6yFj9w4iAb2W4aAWDq1r7y5w8i8x9uDqBTq2xHwEz7uBY7XNk8iLg8a8n6u5yEdI" +
    "wGnBnFx3w7pEd9tJoDq4i5iCb6c3a4bAw4qCX2e3W7wHl5v1wHyJr8_AyFySXLwCgB6h7aCy4Y4ZBx6-2gAZFlDdBc6z4_Bl" +
    "KeSz8y5s5xAWe1tDga1X8c6W60f3oDvBq7c9m8x1aRYe1yg1lBs8q3-BvFiAdKp3j5o7d8ZDfC2cJqEd4-OeMkb1n2YDsVoE" +
    "SwMa9dJ-D-CuDHh4W7qNrIaNqTkq1i2c6m9x9c4OqEyHXDu7k7iGd5kD-Aw9z7d5u6y8qMr9y3s4gFeBeCmEx4yFqBv3s3qM" +
    "e7Y1WEmBr1rAy9W9m6WAj1f1r6cHc3kElBcY1e5kNZ9b4rAY6TyC-Dqa1g1v1YLgJ-5aEh8Y1ZDwQh7W2mJ-H-Koq1u5sFcJ" +
    "wQP-KiLuRoCeOh5eEWBx3YAkAz5g2eNrVkIe9yPyDk5u8d7-GoFYf2eDwu1eRa6y6W62f6Eo3Ki4g26Z4w6cJW5v3sG-EcL-" +
    "3r1s6k5b4WJk9YE_6wKsBWCwLeY1wUn5o6a5eEwCy7s5uPc8n2Z6u8-CuKoOy8yObQaVch1cn1mMeg2yGl1W9wDyAYc1z1gl" +
    "1-8l2t6k8n4mAgGEcLYEi8h4-AYAWBlS-Ry8g7nAcf1yEgOfFUe5m6t7W9k8g8p8c5a7uDl4uFaFeCl6YIqHuFj5kFyQYNp1" +
    "uFc8W2i2uCjPw1tKqKu4j5d8Z5lR00q7mRl20c6XX1iEnFWW1Y7YEb7oLkDkFw7kh1gEqGqLy8uCuQb1kMa6fAe6cBX9g3a4" +
    "w3YY1g2uFXBx3uAYFk8c8iIc5-Kv6aBqBgBZ1q9eC-4-QhAh7q8e8Z6m7oOgAc1lAa8oGy7_GwBuLq1p2Y5rak20Six-k2Ws" +
    "_LW5l9v3l8qT0_1KY2y5_6v4u6cCtJd6m9WB-EAvIc5fAn6z4aACipWl2Wa_Ls_10mBkAPeIlHWPrW1rb1c1ahdj2kfuMeGZ" +
    "Eg6lIfH_1u9_9hEnBaAW4y7Z8w8oIuFZ3k7r5r2Y8rFq8gGh3m5qMXOuIt5m1m3l4t9d8s1iXZj2-lgMy9pGGvW1Y6a1n8tM" +
    "y9-6t4tMaJZ1X8z9W7h6mDv3n2W7m6SiNbEy2uN_FYAw6y6l4gH_6f2-1iBzE-7c5e4_6aOdAs4iAe4X6kJzFVIYcYj2YnWN" +
    "kW1vIkAtMgNmEY1mCZa1yFc6aNfPp4s6XP8kyzi2WeiMkGh1k9w7v4w58iraj2ggwMaBhGkHs9xGsH8yYbj2awpMw2pBoHw1" +
    "_2mAEqYXj2WoXNoCv7wI-AwHl3kSWMdy1cCXBp7g1ayZj2moxMW81p2X9oAf4y8u6wFjFk630uBaH0ZAzB-d1yRam1gGlBqF" +
    "lW1yAn8d2Z3hEhl1p6zHbAw4l3h6t5XHu4Cs-Yj2apzMgDZCl1zAWY1o2m1a7dJf28goZj2qnbMkJm3t3cBt7k1EYkaj2ufc" +
    "Mel1h3nHq3s1iA_6Kf5d9dIy58sgbj2ktyMiPh2u1yFdAg48YiYj2evtMwOxBcJc9Xc1k8EWp-i2u_sMeBW5w8_CYDk1mHoC" +
    "ZUeAX8oGIocdk2mYjOwPd3yCc5a2iCl8ZDn2WBl7r7bFk7y4t8Gufbj2avtMY8XJeB_4-Ds8f3m9WGq3p2cBrGy6g1uvZj2w" +
    "ZYNCXn1gNbAaDnRXSbBY4rEYKXBia1t2oAw9uJf5qKuDzC-Gc6e9t9k8y4oHp7qAi8wHZCuLfn1yUdMd5v2hA",
  ],
  [0, 5, 0, ""],
  [1, 5, 0, ""],
  [2, 5, 0, ""],
  [3, 5, 0, ""],
  [4, 5, 0, ""],
  [5, 5, 0, ""],
  [6, 5, 0, ""],
  [7, 5, 0, ""],
  [8, 5, 0, ""],
  [9, 5, 1,
    "EaGW-yi2WgqPsak20v2i5g8i7a6tCe70_2q8-EwDn2gDY8Bc4bC-8i4d6kJa5i6cO-4a3W9Y6xFaNh8m2a8rJ-BuLW8g8jA1" +
    "wJYCm8n7c6q8JnBwAW4g7kK6Wi1eb1i7f42fX1cBq5n1aGyFW4q1o8i8v2b6y9-5c9WLp6XEWRsEy8Z2u8dHcBYn1lJs9-9r" +
    "1wAUl5oLi4sAX70oOsCv5m6dKrEh3sa1r3qF_GjChHoy1kLjCYAp2X7s1iAhHaFsZ1vO0WMq8r5t2bIoLaT0eM_9i7WA00yb" +
    "1o5hv1oQgw1lCjCr8Y4e90mCqKmUx1a7cApBmQgEq2c6zAe4y7dIaAd2WDXe1Y82oF-DiJpGXNg1m5jGg2vCzExHp4x1f3d5" +
    "o1v6o9c8v2o3x5-1i1WE-3WCWE3mDlCZ4ZAoChRx1p3uAgb1aQ-Aa2aJdCcp1-Em4Z6v7Y2t2XHfW1d9s6r8yAu1w3iAsVh2" +
    "e9uA1lCiAp5Y8g7WUp50_Ah5-3hFXHdg1wNXUz9qSb8l1l6WEm2f9j6k7Z5sW1z1Y6WBc9E_2k8aRwEs9Z8uDm9w5fAgNs5i" +
    "J_EbFiCgFuJu88s7ZFz5h5uCd4bB_8-HX4a4f8WIe3pMlCih1fHv3kJkDa2l3WAnHW5a7g6b6w8uAa3h7a6mB8h6wByECa8g" +
    "Cj9m6g7-Pi7w2X2mDeKgD-Oa2YHhIaFW9xJe6g2WO-Fa6x5W4ySm1iZ1wNjs1jAyFYNl7-3X5f6n4uEd90i9Cx3kBYGi6uFx" +
    "FsFh1iBaCWNy2ZBeJvg1b9v5c3-3a7e9IiX1m1Z1oMqAlAsF-3aB_4y5yB-Dj7tGf2v7v6-Lw1w3c9tCs6q2k9cIk7WKcRcI" +
    "-9-S-h1bSZGj9KZ3y8gM5kAcKyQfPwUcBd9aBfg1c4yb1YEs7uEz5o5n6v40a6e60X1uHcAi7pAaTq4n9gFoDu2gEmDp2lD0" +
    "oCdSm8i1x5u8kJj3jGXAUZI-Z1oGeu1z9q1e5QfAW5k3g6hBxExFwJoA0mAl2c2m2g40eux2_br30g1yWlm2cjfQw9EiImKk" +
    "Tt2pQj2r7XBsCY3r6t5Y7_3gFa4y5b6lBJc4l4sNw4z1v9cAeI-Gm80cp2dn1lIlFvJk4vGg2yajm2apdQoDZ7yEg4qAX6t6" +
    "l6g9y6kCXCYOw8w2rCq5cBoEx4cJqb1X5Y4_2v9j87d3s9Y6s3dF-4e7uDha1I-JhCn7z1-1l7iJzAn2vFdMyY1XTs4f4w9v" +
    "8X7s6f4h75q8lDtAm5j8lCqH_9_R-5LvAEmrjm2qkkQo4_C-8i8Ix8c5q2_7uJj7a1AWkim2mfcQa6h4n4X7kLQb1kA8Waml" +
    "2YltPWB_9c6u9d9WAEqiim2kjdQWCvUu2e9-JaB_HWKr6Z1y4Z7",
  ],
  [10, 5, 1,
    "8yIWaom2uvfQoJy9cp1em1wf2mMiGiOoPgCxA-CsJg3gNdBk1hBzSzUgDGd5rAqZ1Y3iDhCZNlIZTFuGnCr8rCyAY1_5p7p6" +
    "k6h4X5m8nBr5rExId3W1u8l5v8-KxDd7tFcAd5hFtAm9p3_CdONvNgAtEv9v8wGv69rEi8YBu7Tk3dBk7c6-4c7X6Y4s9s9x" +
    "KkGiBX6oVu9b9sDc6W6wFpIy4oAu6t8ii1vAZ5_Im8x2r8v4uAW2q3x9oLW8MxEeNIn2o7cEw5ag1f7a7e6hDW9gMc1p5o8-" +
    "Ff1x8g9-LY3m1a7yFlGZ5dQt7v4w7v2h2f7kMn8o3nIx6_8uJbHkAW5b1r8k60a8Y3k2sEYBNb4q9YFi6g1wB_VjCmNsRyTq" +
    "5qPz4_4m4q7k7Z5x7gCY2rBjBm1n9gNxAuGjJq7Y3q5vByEW2l9v1k7t2lCv4dFg9ZDt3z8_BmHd4rQ9WPZReNYCcj1Z4aHc" +
    "GwGp1LqDyEu3u3s9sY1Sg4kDcTQgBt8qd1c8gB-CYKX2aPaDr5cDsG4WBt9mE-Bi6X8eB-7t3m8h7r4i7w4Wv13-OpRkCoAw" +
    "1oD-f2-c1iZ1ZAdKBu7X8v4j6iHFWHi8i4WHse1oVm_1-Lu5-GqQiB-6oKmUo5yPsGiJf6u5u3z8g3-2c6WMZ4YUuJiGY2wt" +
    "2eu1yY1w1wCYEYy1wTiULoEkQX6y3aFx1uMeOue2-Ti6-GYHf3us1aOoTm2-3gOgDW8s8sMb5YAyViGn6eCq7g5p3kDY9y4x" +
    "9k5AoBeh1eCjOdHcH_FYm1-HqSiRuLq32oDiNkG-5uHYFy1f2iDWFeL_FZ2i3t6hCt7jHy2-IeGtFy1q3WGvAWAu8c5oM_6o" +
    "AzEz7wIuEcLXLq4-IqD0f5gGw3cBoE0x7iFBuMa8e1g9zBj3h2Y7WD0PaQmIuKr7WScN-9gKkT-m1aHgSWm1pFmHsMk1uHmO" +
    "kZ2qDaBwBYIz3oc2YVoRWOIqPYMg6bAqIm7yGj6g6Ye1wVab1wBxLcFWPi4m6YSuGe4iRbKqGZ1v4qZ1kMw7YIYW1cMu5iAw" +
    "BZ2a7fBh7f8k8g8m6c8Z4aq1-t1iVi8y5W9bFf3Ng5YI0cg1oLwMiY2av2mg1qe2qs1Wn1eDYd1mp1qQcBmX1-Soc1av1cs1" +
    "kVwQa6ek1ec1sv1oUgKoGu2oRcMcDsQyh1iY3el2o8-Jsa1iU0oYa1_br300dux2c9yF-Qi1e8n8v9hJZX1fEs4lFZ6f2Cia" +
    "um2wZZQa7_8iDg6BrFaJW2jDeVOYvvm2gZbQY3_KaHy6qLlQsBe5pNwGVaCeCg7rEu9p4iHxB_4e4xJAgs-m2weqRWH00n7e" +
    "Eo7dEqA",
  ],
  [11, 5, 1,
    "6o2Wgdq2kjbS--1aq1i5y8X8sOco1-Y3sY1oRkb2YUWAkZ1jCyIY8YNz2eHoBY9g9qTwOYZ1yd1yTWBco1-a1sv1sj1ce1d5" +
    "o3mDsIeC00Z9mQ-GYy2ax2gi1uIed1X1n2oMif1oY1BWf1YCkMWKwFm2yHaZ1gl1yKeAW1iNom1ii2Yl2wZ2cr2kT_8WCmAg" +
    "6hZU0CiWcs2ehdSi4bGeSkE_HWP_C_2-3rGmBktns2oakSc8XLZ8rBa8Xf1od1hd3WLvy3g7XANrPnAX7sZ1zMgZ1zn1mX1t" +
    "NoAev1sp1yQe5oVsUgr1k8ee2wy1Yi3aY1ol2ka1ym1ky1ia1wi2-8qCuDkKp4W3xZ1e9ZUaAx8r8r2-LfAmx1qEuf4dJuDY" +
    "7x6c7k7W2vFwGq6yIoF0l3dSw5j9X8b7oe1nDRWBXGu9sUy20wY1sDdSef1fE0vGlR_7bf1sJ0X8We1rSoAKj2i8Wm1q4sGX" +
    "EX7hSXb1o70z5YLrMr3zd1Yt1zq3FhQl8nA-2rLd9hD-B_m1q6oNgPYRj3cq1yQYLgBWg1qTw6b3gVeW1sFp3iAxAn1bFWFp" +
    "7f1u7YH_HaTr4mm1vEoOg7eHnDwNp1-Hy8YExEsSj4cb1rFsDfIQg3ZGn7lAdz1h30bGn900WElR00mBfu1gPrAYG_3lAhB0" +
    "0f7ia1lBxJtIkc1vB0WPkDbDx3vIuZ10cn1vIe8j9ZAvIW4j9dEhAf8iAg8u3zs1aLjRAlRfCvBiFm1k9ZHW80oOlRsB_Pj2" +
    "cc1iX1h2uIWC0jIcIg6uBX9oKZg1iY2sEgh1hLg-1y5c3zQwKrNcj1dY1qDZMYJpa1iAf6d4q3s5hCu6rI_8lRe20w8Ye1s1" +
    "xJY8k5q3dm2yu2bf1sq2t9cd1d1mPe7m8lAe7n2qH-C-W1KsUfo60g4rArCpQzw1Zn1nEzt1tY1Ze1v2pMlQdW1n4xw1q6nn" +
    "1mLfm1vKvi1ab1rZ1sEZRe8ru1zj1tX4r8Z1zVdo1hQZX2dEn9Z1lKn6Tu5v5X3vF",
  ],
  [0, 6, 0, ""],
  [1, 6, 0, ""],
  [2, 6, 0, ""],
  [3, 6, 0, ""],
  [4, 6, 0, ""],
  [5, 6, 0, ""],
  [6, 6, 0, ""],
  [7, 6, 0, ""],
  [8, 6, 0, ""],
  [9, 6, 0, ""],
  [10, 6, 1,
    "8a4Waom2WmfTWcr300msj3XVhMda5tKlr2i1YGX6tO0W7Y6zt1Nvq1pBbb1q1rj1cIlDyKee1mQwn1sHsa2o3qEb32b84qNk" +
    "c1eNg8YTsGh1r1gQo6oAYQYBu8sCqAZ3mo1qMyQk1kAqMWMwFnt1n8nY2c9_d1v7fu1cTrp40j6hGfVld1j9dd1dm1XQ_Ps5" +
    "p5eJze1t2pZ1k7j6b9fp1b7c4dIde1nMfMgC0hEr8WAy7s4bUmBW4-5nFkRYAi9rDgB-4YGx9m4F-JeFiJbB-8k9b3I-4Xux" +
    "208wyfp2stsVmRq2k7w7zY108wusp2qnsUmR00u6lR08wgmp2s_gUuD00uBtD0",
  ],
  [11, 6, 1,
    "IuSWgdq2WmfTiZU0-_1gc1cm1g_1mx2aq1o7aFyMeGYf2cLaGeVqj1eTe6mKgKX8X3-Hk9qMXGWQqImAW3qFnEi6oAqHd7mP" +
    "m4cQyAmEjBW6eY1md1LeJmk2am1m5mTkDY6bOk8k2y8XDf1WAeBbBw1pHzHbDAy1_9l9h5c5_6rGf6d4g5m9u9jc1t4gZ1iE" +
    "_2m6iLYBvm1l7x4q6mr1c6sGYGv5ZGmHyBe1W6fFY2-8i8tAt42Y9zG-4xBx4WDw9WDt3WVcAZFy1W1YCoKYFfIyAi8mMrHx" +
    "7f4YGyKcJv3w7eKv5Vy8sBi1j9WDqW1a5Z8qHiEcX1dA-FwVwc1-QqEd5qRiBo1qFqIl8uY1ZLya1BqMqFmJa3sOdMfAj7g7" +
    "Y5w4xPYChUoj1mLq9IgFkHmDqCWX1az2iVsY1yRtv2YIvPsSv5iQg8iNt8mD8oMuNsNbKoHnDgl1a4i9ta1iTZ6WIiOoj1wN" +
    "cDXFyAxNei1eDgAHuDoNcFaGsNe3u9pCkLYKwDX4w5iZ1iOuh1gEtAkMi4oArD0cb1sCo2aEv9yRdC-AlCLiDW4YC-Th5kUh" +
    "Hk8mj1sAXKiNTsNwq1qBcFt6ao1eNd3wPW7u5tY1w2f9t7b6uPzZ1q6-Z1Jm5iCkJWBSdBkY1i4wA-KxFWg1w1kMwHW1iX2a" +
    "Vuy1w1i8wClAg4Gc7ml1qd1jCiEoFcMqd1q9x6k6k7o7gVe6qTyGkRb1Y4mFmFWAd4-7nDTxTWHj5gOY7qf1wc2Wb1wq1t4b" +
    "DwIc8-EXFi8a9kAZHW4m4hCxY1u1tMv4iKh2hKZ5Z6a5q5i2zJk3hRmIlDoNdGj3nPY8_4w4W5m9vDTXBeIfPk6na1YUy5g9" +
    "b7a1w8k3n7e1c6i3d7-3Y7Bz9k8-8k6t9Y6mRuKse18uX1gp1d8sUsIgAbLwHh2mVbq1iZ1-GiPkUeMhe1d8bf1uIzVb2d9s" +
    "Qbf1IdHaEn1wOjMoGuDu30YAvMn5ZW1yBrDr6b5oJtn1uQZx1_1_a1dBra2oGf8f5Y6d8lB00e8tDa4pNZ4w5mG-80bGk3c6" +
    "w4n8i6pVy1n9d80kGZ70a7s9aGr9j4n5y8k1y2iCjNsE0j6dE0oCk7bLy1p4-AjY4fJ_c3s8dX1ZQz7zW1i6d8lCd8Z5_W1l" +
    "20tDYBx8v20d8jPhCm1ZAbHd2kInGp9v9uDXJio1Bo4m80l8sa2t1kRhAi4jf1YNxCvj3WQpe1gSyF0YKd8X9Z3kRb2mRZEk" +
    "RB0d6u6c1OyOl7i5vHh5p9kCbf1a4ra2_2bf1uFw9u3nFg8Y6e8d6e8cQwOX3e8eAX2Yb1oIyHmGr5e8oCa4Y3kn1d6gCYAp" +
    "1uDYOtDn40w6uDu1sDZK0W7ko2j10f5cf1X5v4-EeW1_4_Lb30d8WM-3uDiBg1X7qm1c8pFa7lT_8WFoAz2y6yEf7cNu1cf1" +
    "_9sa2xW1tDj20p8uDw2cf1tEi2z9h2e8tD7mRbI0m7kRf9sl2u3_Aq6W4y9kNj40f6uDe6uDl6sDs7ym1z4Y6nCuD0y4jKYo" +
    "1f6-s1bUkRt40zBuD-B0x6qKf8Yc1-6m4cDeTWCfKaBx1s6gEm6ok2m1lGeCkEqAn4oAkq1oGfKeIe2aLxr14wW1qGkMaQb4" +
    "-4dNX8v3e9_h3s5tj2mh1oE0q9Y9hs1s3XIm5h9mElRx9nCw3t5sNgIgObz3qb1ll3Wp1fD0kAq1ZRiNm8eH_h3mg1lu1qu1" +
    "u1-GeFyFoFc3YCiHXh2-Q4EbbS0w1nDtIvPhTtKqAth1lHdQpLtX2Z_1pa2pp1dX1rh1_9fy1g6pRZ50XHo7l4dD0d4kKWMy" +
    "7Z7k7-9i7p5s7aNu5Yd1sOvGqCeAkBul4ab3e5qZ1dAaKEiTs5cC-8l4fCkPba4vv1_Lnk1l1tW1pHvKtu1rPhKZHjf3nT_7" +
    "t58suht2upuViE_i1w7k5hJkw1Awjls2yvoW1qFlAbCq8iq2oG_a1q2Csces2c_nW1oLhCy5k8wDrBeSOpY1sFMqaxs2sgrW" +
    "1kCc5x5i5j4f5a7cEsl2qGz7o3mW1p5ha1sDbv1dFzFZ6-Z1saks2sirVeo2lQgQzOyLa3s5zGfCW3f8dd1hZ1l6ds1kLqv2" +
    "dn10s7s9b5f6z5mc1td1oEGyGqG9XD-Fn1tIf7lMa3Yr3dh2w9XIlDxAYBvCt2r7au1pp1Pfb1wEhRuVlTc7ll1ZKv-1fo1Z" +
    "r1rHz5_1ZPhGjJg6zEx1jk1pMtq1p8Xu1i2hKoOjh1of1jp1Y2bUrHfCoIjPZ3xOsAng1g2nz1xMjIwBd6OlHpGXKWAnLn6x" +
    "OeJri1r6fKl7x-4b9Ze1pIxHdJzq1q5r4b4rj1-ChNtFzMWCj2o1zHf8l7vE-BXDl8W6_a1bLjr1Z1lY1nBZCXIZ4mDbRfx1" +
    "Xa1rMfW1WFru1kD_Lm_2jo3GWIZIcIo800m8kRj40dMkRuA0fFtY1fPaTbf1q5u3h4n5gKrTq4hq1y9tHc7Zh3YAxOgo604m" +
    "5WBu5b2uZ1kJka1Y2iKe10yRcZ2WLuRq9eW1Z6Qm60sLWf1-Fis1mi1uw2wg3al4Cwk1pGoDv5qMeEsm1qv1up1gh1sNj6e6" +
    "o7u20j8sy1kX1X1x6jLz8gb2-Ngl3mAzi3a2j1e5aB00-Hr900x7lX1y7Z8yHqf1gE0a9yj3jN0bBlR00f8mRq10z9kRYCc6" +
    "Z2b6n5kRo5mRb9-s1z1qa1v6tHnCmt4dLiGp40qkDj5W9Y4iW1l_2gz3ft1co3tZ1wk3z5uc1i6w9_Hep1Dce1tl2ue7zAr6" +
    "0uA-9d1_9qSpc1z5kNYElHk6kBq4X2i7lEUqAs2hEwE_UX1q8mJjUa3-5a3j4WAwe1mAoLdGvOi-2xx1yZ4rBgHpAe1yDXEs" +
    "EtUs7_7b2tAy3Ka6_EmMpe1l2hCyIfr1pZ1gY3lCY7f2wEXEZDi1zA-Fr2rEt8q6pE0g6yB0lBZ7w1jIhPZHdGgFvGh9_5c7" +
    "jDn8vCw5m3-KoIeLXFgLqIW7g3sb1oIuIyGZ1W3XEy6JpAoJn3sBZEc9u9W6de2aW4WUxz1bAhCXI-F-2x7l9r50W9jIq3e6" +
    "cMfY1kCkJyFb7YGs9xBgAk8ZN-e1XGw4qMq6_9-H_Es2i9k3d8k8YBy6n6cTnBe1YEk6iErCw4yNzFu9iG0e4yEbZ1W2iN0c" +
    "8m7s5v4i4e9zCtW2YBdk1Mgw2q9gZ1iEgHd8i7KaNnGdi1w4h4hLY4o6uBbCc2u5w2GaSmCWAi9sQs9m2rCc2eBAWFuD_Ea6" +
    "o4s6Z9DWG-2dBk8kKv2r4s7gMi1w8YCpI4wCe9Ny8bAo1oGo4p8y8eE3-5k8XLa8aPa3gEmPZEnW1aFe6k6Z8dGlCb5j8mAt" +
    "5hY1ve1oQGW2jGrOtAxLXMrBvKc7X8b7pIsf1Wh1YMya1-Ewo1YAeg5W7aDnBY6h1zj2z5sMw4i_1jFoW20W3d6p5d6fAaAX" +
    "HtFzFq5l9j6d6f2W5l2lCdOqPs9oBlEy1jScReIi4nDyBW2wCfW1WAZ3W5aAOvHgAuGwHjDgDEgA_JsAyG-JfFYOy4cEr2WD" +
    "0_E_Cu3u3mJnIi4Y5mChEk2WEe80d8aIw3-AqNZ3wCkSsEuG4d4t5a8r4iCk5rEj8yGp5X9bTcHd4xQ-3xGh7qCbHZ8lOyg2" +
    "Zf1_5xNY5dEw7a8r7ZFyJfUgOtq3dc1kh6zUwr2ZPol1dDq4q8c4hAsJpHv9cJCy3z5h6X4zKx6XKa7yHu6j4a8eA-9-Hf5z" +
    "BWIlUdA_F-8qDmEgHa3kF_FhFgOjGf1sBw8tLgY1f6o2m5d8X5r7rY1l3hJmId2s6oHh4cNuFgKlHZOwb1fFr6zUa5-UgBjI" +
    "-4eL-4lFeO-6zGnFjAf9g6W1cIsGe3f5u8d9t50eGrA00uMxX1u9hAeGuQaBn9oY1x7x5lW1s2cLoId4x8qJQ-3v6i2gy1s9" +
    "cFs4y2tw50Wk1zZ1z7z-1Zz1lj2AXE-8v5Wj1oOaIkf2iQr7i9nCsHlz1bZ1pj1dTtAtOyQt2WF_g1_BzLu5Xb1nByGpj1d2" +
    "_FY9f9wCe9Z5WAkCwDhUwBuAi6-r1hg1-N_BkFW2i4fMzZ1WCpFj3Xy1XW2xZ1zOjr1q4p6ZBva1b4xN-DzAuNkAcCbBsMWD" +
    "yCXIcGgZ1Y4lCq3dx1j9xn5vs1rZ2ra1i4tHiJvAX7Zh1-Ole11hM-t1ly1X4pf1nClKqBb2t7pAh7m4W1jA-J0fJp6jKpPl" +
    "7_h2e6w30rBzA0hBXJkFZApJlTeFl6t3XIvHtGuEY2a3rIeJ0f4t5dFw4rHpTid1x2fW10oArGbCtG0uG_80W9m50cBt70XJ" +
    "nRaHx5tHpAr5i9zb1tUjRn7g1_9wEs60h7sK0rKpApEm9z3l5r1i9z2XQwGdAYb10wDvGXHnBrIoBsI00yDjRh4lRY10mA3f" +
    "9Jh2kFZDs5vEpFdQyVdc1Z9pPzMZ9m70rEbDwRjX2l7ff18wjrr2oxyVmRv7l5y7m5q6Aoolr2olbW1u8r6q5gNj5g8r8f88" +
    "owYs2szgW1uAZBsD0v4aB",
  ],
  [12, 6, 1,
    "6q1Wmyt2ubYUiq1xEY8e5x6r5ee1vGyGhNyb1fMaPpY1YDr8WBe7qCb9fJ0oKhKYf1pC0s7rIg7cDmDpe2wr3bKmm2lHyX1p" +
    "2aVwDcHpW2-Z2_Bup1m7cRzk2wY48isau2gazTmw2xe2s9eC0-Eg1owdu2mkwTuj1lv1q2rEe9b2v80X3ZRiQfRtCXBcJm6Y" +
    "Qv5lOyGhMqX1o1WMyHYB_EkHzG0oEY6SsHlLiCmFe8tq1yR",
  ],
  [0, 7, 1,
    "E8We-h1Ws-W1Wcr300WrX3_br308aqil1efnX1kR00c6jR08w-cl1efnX1u2x7mR0tDwGAgrel1YglX1-GhAgOiAfO00q98s" +
    "xel1kgkX1oA00wFnA0Giqel1qwjX1yHZCiMaCeH00wFbC00jDjRY5Imkgl1ugjX1MxFWEj3kR4uDeBbf1v60uEkR00YD",
  ],
  [1, 7, 1,
    "28Wkpl1Ws-W1Wcr300WrX3_br30",
  ],
  [2, 7, 1,
    "28Wqep1Ws-W1Wcr300WrX3_br30",
  ],
  [3, 7, 1,
    "48Wwzs1Ws-W1Wcr300WrX3_br30Aoiav1-klZ1i7d90e6aj1d4rHaA",
  ],
  [4, 7, 1,
    "48WWpw1Ws-W1Wcr300WrX3_br30EYuxz1oavY1oBn7ko2c1kRoI0aAxDo7la2_3",
  ],
  [5, 7, 1,
    "G8Wce-1Ws-W1Wcr300WrX3_br30Aefp-1qaxZ1kR0a3_60eEnUg68Yts-1WmuZ1mR00c6lRg7IcWr-1cdwZ1kR0n7Z6o7XAk" +
    "R6s3y9dK00gEfc1uACoot-1WusZ1kR00kPjR00pBWHx88oyu-1kxoZ1-C00kEzC08-ej-1krtX1aA00qFZA0Aqfk-1wbtX1i" +
    "e10i9g50gAtn10",
  ],
  [6, 7, 1,
    "28WizX2Ws-W1Wcr300WrX3_br30",
  ],
  [7, 7, 1,
    "28Woob2Ws-W1Wcr300WrX3_br30",
  ],
  [8, 7, 1,
    "28Wudf2Ws-W1Wcr300WrX3_br30",
  ],
  [9, 7, 1,
    "68W-yi2Ws-W1Wcr300WrX3_br308gYek2khgX1-E00-FzE08iZbk2svgX1y7s1u4yFpC0",
  ],
  [10, 7, 1,
    "Gy9Waom2Ws-W1Yux20g1iCsr1oQr9cE-IeGtIe8mSc6f1mLlRYEr9sEuX1wCn2WFhK3nEeIwMw9yC_4m8wFpi1yM-7wLlCqC" +
    "mEs5X7W6yKk1k5XLaNaI_IkMaUiFdMy5x6e9yJYMuTq9ZGwGjLv2Y4W5_Bm2oA-6f62o4e5f7e1Uw7aBg7Xa1b1vGXIvc1z5" +
    "vPWCeGqPp1iCrc1nf1bx1hJXm2a1f4k7_Qj6tHgAxVh8tPcDpa1Z9fW1e2_x2tMgDv4_4Z4rBu8d_3HnMk7Z9aEu5m4_9w7N" +
    "WAy8W5xJa8pg19la6og1s8W5pHW2W4_6t8h5l9i5kB-7rD-7nQ0b6YEaPZ7zZ1wY1g4uT-EY1l1sEqHwEoGy1o1i9yB4sBaI" +
    "g_2sf1i9-IWZ1-F-h2YMcY1r2ac1WE-X1YSgSz4mPo9YAuEmOi7o3WBqj1Y9eIeJmj1Y2g7aFyEi2k1sGiQy4yQWc1oQm6n2" +
    "-I-GuDm8gKyOcJqCd1aEcJ-Mu8ap1QY9mOyTZ5ce2wX1mPfF-7qAqGQm2cMeW1gQqOa3iIqLcb1aAkj1d5w6ePYIkIuf1WNk" +
    "r1WGwZ1eTeSo2WEZDiFv1u1qCeCa4X2yKeByKql1kKySWMYg3-Hr1sE-IiAuHoPwd1-9X3eFgIiEo1eGgSmZ1mq1e60efp1_" +
    "br30c3yirp2YbXX1wOX9j5rEoQrEk1bImb2-AuLvErIv9j3t8sp40lk1aOz8X5pe2kDWBYc1uTkEor1q3u7z4j5fOlGt8WUW" +
    "8k8uOgJq5u-1gn1u3YCmX2cY1i1iFpd1X2rLXJbIyAfRv7va2mEXHf9bKw3_8j6g7d7lBvC0a5vHb5xEa5nY1hF-El6rDzDt" +
    "Dj3vLc8bDZ7o6x3X4v7xn1jGX7v9e5X4_9q2c1-f-p2qocX1eZ1tDuDe5Z6a4k5s2qObEd6YFjPiIuZ1eZ1hHqGo2YDzD-7q" +
    "4Y6jLp7bMhNc9r4t1zKiDPs2z8y1egjp2-lmX1kFpDa7s4gVt9eJe7bFkBOmCee1x3b4oAuZ1j2X9y7YUo8sIvB-1x5h9t1k" +
    "7jCki2e1wHeIhMYJi9aJcOk6sEuRkd1-UdGY5_X3X8pg2ff1hZ2bHxCrEtq1rNu1xFMkmXq2e_bX1y5XBW-1kCqEw7gEqX1c" +
    "y1eBbOqMfk1l6fDjNy2l9jW1ZMm3miup2aojX1qZ1u5u8kDwg1iCoScRqf1c7-X1fb1m4fIkL_5m7dJwDn2YPnp1cKj6s6hG" +
    "eDu3q5gF-ToOef1wCwSoX1ua1Z4oSyHw2-70Yb1f4mAo2wVu1Y10yd2XLa2tDpC0_ApE0vCf70j8_90TuFiVuFh1uFyZ1wIg" +
    "7l20CjQ-EnDiNZZ1d9ze2w9pb1g7q7g4bq1oMpk1r8VnFhX1XTkAn5pOZi1fl1fNx7r6w2z7Zw1ze18mWgp2iinX1wBd8eUs" +
    "3r6a6Qwebp2-WiX1eEr5y4bFme3xFy6yAr6c6ZIp9rb1g5xMqCIq6qBo1rA-BpY1a3",
  ],
  [11, 7, 1,
    "Gw6Wgdq2uXjY1WQa3kGoCl8kHq8i8eo17KgAq7w1YFzJqPv1W3iGWGi9np1q3fPgDpEcK4uY1oMcF-f1o1o9WDsQb5rAcCUk" +
    "FkFs3b1qAcEwAYv1wHe5mFcDe9f2e7cVYJ_1y6j6_3nDm8eA1q4u9el1q13m6eIc3nApf1YAxCuAi3nEoQu7m2Z2cGYEuc1y" +
    "OsTkSoBkMp4oY1uKWIf4y3c5rAe4mEW8c97y3v9aSr1kLaB-E-KY1yHhDq7-EY8n3wFcg1c8sKlBkGsY1qm2-m1Yk2i3Yj1s" +
    "JyM_4am1qLoJuFmSuj1oOqImd2YIeh1Z4ml2oY3at1yc1gW2qMur1y2kZ1iCkNr1a9hAoQoQet2kX1Fyi1YBTsTmt1kY1Yd1" +
    "iZ1if2XEi7uGX4qZ2we2oW5mr2ud2uJuRv1qi2qNYw4oX2yf2ah1Wm3aX3zPlBWMqJt4o7aKu3c3eCsEw9pIrW1iZ1kh1-_1" +
    "-n1hwk20g2adqq2WfaX1-KbD-Kj1W6r9hAlW1a7zOvh1tx1uU_6v9k7il1YCz6_Oi3_OcbS0u4qEXCaKxv4yi1hj1YUk8cAX" +
    "7c4ZIXBdc1wEv7y9WAuPt3qI_Z1a3Zr1jRby3fa1be2lA_W3SnCfAm5nD_q2oDab1k7cBs8X3o7nZ1c3Zt5gz18mwgq2YpiX" +
    "1iEb8cRs7bJa8CWqjq2qlpX1A_6sr1Z6cBcOpn1k7tDj6SWgdq2ismX1sNsEoBZ3mDgPqUcD-X1n4kPgId4e7_Z2u9hk1F0u" +
    "8nDe6oDjPZKW2W2umws2enaX1gc2rc1-GbLo8XTWI_IWb1nKah2tw1uw50qZ1-L-BeSfF-b1rf3uy2_Lgh1dM-Ix3cJzCq3n" +
    "Qz8s4bW1df1xNqGxMt9ClAnDzGmDtIk2WF_MpCr9lOwBu7eH_Aq4e6i3tk2dBtj2WK8Ym_s2WmaX1cl1d4Z8-DoJc88cofr2" +
    "ukbX1g7p6-QwAxHY3",
  ],
];
