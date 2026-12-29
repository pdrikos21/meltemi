package io.github.pdrikos21.meltemi;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
class MeltemiApplicationTests {

	@Test
	void contextLoads() {
	}

}
