# Speech inference assets

The browser loads these static files on first dictation. The site sends no audio or transcript to their publishers.

- [Transformers.js 3.8.1](https://www.npmjs.com/package/@huggingface/transformers/v/3.8.1) by Hugging Face, under [Apache 2.0](LICENSE.apache). The browser bundle includes [Hugging Face Jinja](LICENSE.jinja). The bundled ONNX Runtime Web files target [Microsoft's runtime at 89f8206ba4](https://github.com/microsoft/onnxruntime/tree/89f8206ba4) under [MIT](LICENSE.ort), with [third-party notices](ThirdPartyNotices.ort). A blank line in the runtime module has been stripped of trailing spaces.
- [English speech recognition assets](https://huggingface.co/Xenova/whisper-tiny.en/tree/79fb389fc764e7c395bd330e9531d9d32ada7049) provided under [Apache 2.0](LICENSE.apache), derived from [OpenAI's original release](https://github.com/openai/whisper) under [MIT](LICENSE.whisper). The architecture metadata file is named `asr/speech.json`. Weights are unmodified, quantized ONNX files.

The runtime package was checked against its npm integrity digest. Both weight digests match their upstream SHA-256 hashes.

| File | SHA-256 |
| --- | --- |
| `decoder_model_merged_quantized.onnx` | `dbb2e063b7fbc41d9803b9698f93ecb035c50cbb3fb87b56cb131e4a5eb99059` |
| `encoder_model_quantized.onnx` | `8cc3c6f8563d1b3fbd2c5af9f64c2bed8b020bc593c402d1ef53b9f08fbf1b90` |
